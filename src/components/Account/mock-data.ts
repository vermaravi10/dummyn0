import { AccountProfile, LinkedAccount } from "./types";

export const accountProfileMock: AccountProfile = {
  name: "Alen Soly",
  username: "alen_soly",
  email: "alensoly@yotta.com",
  profileUrl: "https://n0.app/alensoly/profile",
  initials: "AS",
};

export const linkedAccountsMock: LinkedAccount[] = [
  {
    id: "linked-1",
    provider: "email",
    kind: "standard",
    label: "Alensoly",
    email: "github@yotta.com",
    isPrimary: true,
    canChangePassword: true,
  },
  {
    id: "linked-2",
    provider: "company",
    kind: "company-link",
    label: "Link company account",
    email: "Use your organisation's single sign-on",
  },
];
