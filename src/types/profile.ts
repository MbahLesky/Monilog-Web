export interface Profile {
  id: string;
  name?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  avatarUrl?: string | null;
  preferredCurrency?: string | null;
  createdAt: string;
  updatedAt: string;
}

