import { Workspace } from "./types";

export const mockWorkspaces: Workspace[] = [
  {
    id: "1",
    name: "John's Workspace",
    description: "Main workspace for development projects",
    icon: "J",
    iconColor: "#D32822", // Red
    isOwner: true,
    memberCount: 5,
    createdAt: "2024-01-15",
  },
  {
    id: "2",
    name: "Yotta",
    description: "Yotta workspace for team collaboration",
    icon: "Y",
    iconColor: "#435260", // Dark blue-gray
    isOwner: false,
    memberCount: 12,
    createdAt: "2024-02-20",
  },
  {
    id: "3",
    name: "Zeta",
    description: "Zeta project workspace",
    icon: "Z",
    iconColor: "#6A6E72", // Gray
    isOwner: false,
    memberCount: 3,
    createdAt: "2024-03-10",
  },
];

export const mockUserProfile = {
  name: "Hubert Wolfstern",
  email: "hubertwolfstern@email.com",
  initials: "HW",
  workspaceName: "Hubert's Workspace",
};

