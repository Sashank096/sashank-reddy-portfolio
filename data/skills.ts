export type SkillGroup = { title: string; items: string[] };

export const skillGroups: SkillGroup[] = [
  { title: "Languages", items: ["Python", "TypeScript", "JavaScript", "C", "C++", "SQL", "HTML", "CSS"] },
  {
    title: "AI/ML",
    items: ["Artificial Intelligence", "Machine Learning", "Computer Vision", "OpenCV", "NLP", "Transformers", "Scikit-learn"],
  },
  {
    title: "Data Analytics",
    items: ["Power BI", "Microsoft Excel", "Pandas", "NumPy", "Plotly", "DAX"],
  },
  {
    title: "Web Development",
    items: ["React", "Next.js", "FastAPI", "Flask", "Streamlit", "Supabase", "REST APIs", "Vercel"],
  },
  {
    title: "Tools",
    items: ["Git", "GitHub", "VS Code", "Jupyter Notebook", "Docker", "Postman", "Power Automate"],
  },
];
