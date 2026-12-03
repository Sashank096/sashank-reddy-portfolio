export type PostcardAlbum = {
  id: string;
  month: string;
  title: string;
  photos: number;
  image?: string;
  images?: { src: string; alt: string }[];
  theme: string;
};

export const postcardAlbums: PostcardAlbum[] = [
  { id: "album-1", month: "August – October 2026", title: "Infosys Springboard Internship", photos: 1, images: [{ src: "/images/postcards/infosys-internship.jpg", alt: "Infosys Springboard Virtual Internship 7.0" }], theme: "linear-gradient(145deg, #09272f, #147b8a 55%, #55c8dc)" },
  { id: "album-2", month: "September 2026", title: "Veda MedhaMahadan Hackathon", photos: 1, images: [{ src: "/images/postcards/veda-medhamahadan.jpg", alt: "Veda MedhaMahadan Hackathon — Campus Feedback Analyzer team" }], theme: "linear-gradient(145deg, #39211f, #a15a4a 55%, #e0ad72)" },
  { id: "album-3", month: "October 2026", title: "Postcard album 03", photos: 0, theme: "linear-gradient(145deg, #39211f, #a15a4a 55%, #e0ad72)" },
];
