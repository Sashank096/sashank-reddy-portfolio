import { site } from "@/data/site";
import Card from "./ui/Card";

export default function About() {
  return (
    <Card className="about-copy">
      <p className="section-eyebrow">PERSONAL PROFILE</p>
      <h3>Curious by nature.<br /><span>Built to create impact.</span></h3>
      {site.about.map((p) => <p key={p} className="prose">{p}</p>)}
      <ul className="about-chips" aria-label="Areas of focus">
        {["Python", "TypeScript", "AI/ML", "React", "FastAPI", "Power BI"].map((item) => <li key={item}>{item}</li>)}
      </ul>
    </Card>
  );
}
