const seen = [["everyone", "Everyone"], ["followers", "Followers"], ["me", "Only me"]] as const;

export const PRIVACY_FIELDS: { name: string; label: string; options: readonly (readonly [string, string])[] }[] = [
  { name: "dm", label: "Who can send me messages", options: [["everyone", "Everyone"], ["followers", "Followers"], ["nobody", "Nobody"]] },
  { name: "follow", label: "Who can follow me", options: [["everyone", "Everyone"], ["nobody", "Nobody new"]] },
  { name: "activity", label: "Who sees my activity", options: seen },
  { name: "followers", label: "Who sees my followers", options: seen },
  { name: "following", label: "Who sees who I follow", options: seen },
  { name: "online", label: "Who sees when I'm online", options: seen },
  { name: "achievements", label: "Who sees my achievements and collectibles", options: seen },
];
