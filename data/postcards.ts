export type PostcardAlbum = {
  id: string;
  month: string;
  title: string;
  description?: string;
  photos: number;
  image?: string;
  images?: { src: string; alt: string }[];
  theme: string;
};

import content from "./postcards.json";

export const postcardAlbums: PostcardAlbum[] = content as PostcardAlbum[];
