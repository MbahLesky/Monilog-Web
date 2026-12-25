import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { settingsRepository } from "@/db/repositories/settings-repository";
import { TOUR_ID, TOUR_LENGTH, TOUR_STOPS } from "@/features/tutorials/tour-steps";
import { ROUTES } from "@/routes/route-constants";
import { useUiStore } from "@/store/ui-store";

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const PADDING = 6;
const CARD_SPACE = 210;

/** The visible element of a stop: the phone and computer menus both have a + button. */
function findTarget(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find(
    (element) => element.getBoundingClientRect().width > 0
  );
}

/** Follows the element while the page loads, scrolls or resizes. */
function useTargetBox(name: string | null) {
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    if (!name) {
      setBox(null);
      return;
    }

    let hasScrolled = false;
    function measure() {
      const element = findTarget(name!);
      if (!element) {
        setBox(null);
        return;
      }
      if (!hasScrolled) {
        hasScrolled = true;
        element.scrollIntoView({ block: "center", behavior: "instant" });
      }
      const rect = element.getBoundingClientRect();
      const next = {
        left: rect.left - PADDING,
        top: rect.top - PADDING,
        width: rect.width + PADDING * 2,
        height: rect.height + PADDING * 2
      };
      setBox((current) =>
        current && (Object.keys(next) as Array<keyof Box>).every((key) => Math.abs(current[key] - next[key]) < 0.5)
          ? current
          : next
      );
    }

    measure();
    const timer = window.setInterval(measure, 100);
    return () => window.clearInterval(timer);
  }, [name]);

  return box;
}

export function useFinishTour() {
  const setTourStep = useUiStore((state) => state.setTourStep);
  return () => {
    setTourStep(null);
    void settingsRepository.markTutorialComplete(TOUR_ID).catch(() => {
      // Offline: the tour only starts by itself right after setup, so nothing repeats.
    });
  };
}

const CORNER = 16;

function roundedBox({ left, top, width, height }: { left: number; top: number; width: number; height: number }) {
  const arc = (x: number, y: number) => `a${CORNER} ${CORNER} 0 0 1 ${x} ${y}`;
  const across = width - 2 * CORNER;
  const down = height - 2 * CORNER;
  return `M${left + CORNER} ${top}h${across}${arc(CORNER, CORNER)}v${down}${arc(-CORNER, CORNER)}h${-across}${arc(-CORNER, -CORNER)}v${-down}${arc(CORNER, -CORNER)}Z`;
}

/** One short tour: record something, see the balance, then the other pages. */
export function AppTour() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const step = useUiStore((state) => state.tourStep);
  const hasRecorded = useUiStore((state) => state.tourRecorded);
  const setTourStep = useUiStore((state) => state.setTourStep);
  const finishTour = useFinishTour();

  useEffect(() => {
    if (step === "add" && pathname === ROUTES.addTransaction) {
      setTourStep("record");
    } else if (step === "record" && pathname !== ROUTES.addTransaction) {
      setTourStep(pathname === ROUTES.dashboard ? "balance" : null);
    }
  }, [step, pathname, setTourStep]);

  const stop = step ? TOUR_STOPS[step] : undefined;
  const isHere = stop?.route === pathname;
  const box = useTargetBox(stop && isHere ? stop.target : null);

  useEffect(() => {
    if (!box) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") finishTour();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  if (!step || !stop || !isHere || !box) return null;

  function goNext() {
    if (step === "add") {
      navigate(ROUTES.addTransaction);
    } else if (stop?.next) {
      setTourStep(stop.next);
      navigate(TOUR_STOPS[stop.next]!.route);
    } else {
      finishTour();
      navigate(ROUTES.dashboard);
    }
  }

  const screen = { width: document.documentElement.clientWidth, height: window.innerHeight };
  const bottom = box.top + box.height;
  // Everything but the highlighted part is dimmed and can't be pressed.
  const hole = `path(evenodd, "M0 0H${screen.width}V${screen.height}H0Z ${roundedBox(box)}")`;

  const cardWidth = Math.min(360, screen.width - 32);
  const cardLeft = Math.min(
    Math.max(16, box.left + box.width / 2 - cardWidth / 2),
    screen.width - cardWidth - 16
  );
  const cardPlace =
    bottom + CARD_SPACE < screen.height
      ? { top: bottom + 12 }
      : box.top > CARD_SPACE
        ? { bottom: screen.height - box.top + 12 }
        : { bottom: 16 };

  const title = step === "balance" && hasRecorded ? "tourBalanceSavedTitle" : stop.title;

  return (
    <div className="fixed inset-0 z-[60]" style={{ pointerEvents: "none" }}>
      <div className="absolute inset-0 bg-black/65" style={{ clipPath: hole, pointerEvents: "auto" }} />
      <div
        className="absolute rounded-2xl ring-2 ring-secondary"
        style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="absolute rounded-2xl bg-card p-4 shadow-card"
        style={{ width: cardWidth, left: cardLeft, pointerEvents: "auto", ...cardPlace }}
      >
        <h2 id="tour-title" className="text-base font-semibold">
          {t(title)}
        </h2>
        <p id="tour-body" className="mt-1 text-sm text-muted-foreground">
          {t(stop.body)}
        </p>
        <div className="mt-4 flex items-center gap-1">
          <span className="flex-1 text-xs text-muted-foreground">
            {t("tourProgress", { step: stop.position, total: TOUR_LENGTH })}
          </span>
          {stop.next ? (
            <Button variant="ghost" className="text-primary" onClick={finishTour}>
              {t("skip")}
            </Button>
          ) : null}
          <Button key={step} autoFocus onClick={goNext}>
            {t(step === "add" ? "tourShowMe" : stop.next ? "tutorialNext" : "tutorialDone")}
          </Button>
        </div>
      </div>
    </div>
  );
}
