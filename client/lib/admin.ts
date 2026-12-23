// Types for the admin pages. They match what the server sends (server/src/moderation).

import type { ListingStatus } from "@/lib/listings";

export type AdminListing = {
  id: string;
  title: string;
  area: string;
  city: string;
  propertyType: string;
  rentPrice: number;
  status: ListingStatus;
  hiddenReason: string | null;
  ownerId: string;
  owner: string; // the owner's name
  reports: number; // open reports
};

export type ReportRow = {
  listing: Omit<AdminListing, "owner" | "reports">;
  count: number;
  reasons: Record<string, number>;
  latest: string;
};

export type AdminUser = {
  id: string;
  name: string;
  imageUrl: string | null;
  role: "user" | "admin";
  joinedAt: string;
  listings: number;
  banned: boolean;
  banReason: string | null;
};

export type Overview = {
  users: number;
  bannedUsers: number;
  activeListings: number;
  hiddenListings: number;
  removedListings: number;
  reportedListings: number;
};

export type ActivityRow = {
  id: string;
  admin: string;
  action: string;
  targetType: "listing" | "user";
  targetId: string;
  targetName: string;
  canUndo: boolean;
  reason: string | null;
  createdAt: string;
};

export type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
};

export const REPORT_REASON_LABELS: Record<string, string> = {
  fake: "Fake listing",
  wrong_price: "Wrong price",
  already_rented: "Already rented",
  scam: "Scam",
  other: "Something else",
};

export const ACTION_LABELS: Record<string, string> = {
  keep_listing: "Kept a reported listing",
  hide_listing: "Hid a listing",
  remove_listing: "Removed a listing",
  restore_listing: "Restored a listing",
  ban_user: "Suspended a user",
  unban_user: "Lifted a suspension",
};
