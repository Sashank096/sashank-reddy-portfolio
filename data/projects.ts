export type Category = "Web" | "ML/AI" | "Tools" | "Other";

export type Project = {
  id: string;
  title: string;
  category: Category;
  description: string;
  tags: string[];
  image: string;
  imageAlt?: string;
  codeUrl: string;
  liveUrl?: string;
};

import content from "./projects.json";

export const projects: Project[] = content as Project[];
