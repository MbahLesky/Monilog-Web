import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { Input, type InputProps } from "@/components/ui/input";
import { formatAmountText, getGroupMark } from "@/utils/amount-input";

interface AmountInputProps extends Omit<InputProps, "value" | "onChange" | "type"> {
  value: string;
  onValueChange: (text: string) => void;
  allowNegative?: boolean;
}

/** A money field that groups thousands while typing. Read it with parseAmountText. */
export const AmountInput = forwardRef<HTMLInputElement, AmountInputProps>(function AmountInput(
  { value, onValueChange, allowNegative, ...props },
  forwardedRef
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const digitsAfterCaret = useRef<number | null>(null);
  useImperativeHandle(forwardedRef, () => inputRef.current as HTMLInputElement);

  // Adding a separator moves the text, so put the caret back before the same digits.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input || digitsAfterCaret.current === null) return;
    let position = value.length;
    for (let left = digitsAfterCaret.current; left > 0 && position > 0; position--) {
      if (value[position - 1] !== getGroupMark()) left--;
    }
    digitsAfterCaret.current = null;
    input.setSelectionRange(position, position);
  }, [value]);

  return (
    <Input
      {...props}
      ref={inputRef}
      type="text"
      inputMode={allowNegative ? "text" : "decimal"}
      autoComplete="off"
      value={value}
      onChange={(event) => {
        const { value: text, selectionStart } = event.target;
        const afterCaret = text.slice(selectionStart ?? text.length);
        digitsAfterCaret.current = [...afterCaret].filter((char) => char !== getGroupMark()).length;
        onValueChange(formatAmountText(text, { allowNegative }));
      }}
    />
  );
});
