import Image from "next/image";
import { certifications } from "@/data/portfolio-extras";

export default function Certificates() {
  return (
    <div className="certificate-gallery" role="list" aria-label="Certificates; scroll horizontally to browse">
      {certifications.map((certificate) => (
        <article className="certificate-card" key={certificate.id} role="listitem">
          <div className="certificate-details">
            <h3>{certificate.title}</h3>
            <p className="muted">{certificate.issuer}{certificate.issuedAt ? ` · ${certificate.issuedAt}` : ""}</p>
            {certificate.image ? (
              <a className="certificate-image-link" href={certificate.image} target="_blank" rel="noopener noreferrer" aria-label={`View full certificate: ${certificate.title}`}>
                <Image className="certificate-image" src={certificate.image} alt={`${certificate.title} certificate`} width={900} height={1200} />
              </a>
            ) : (
              <p className="certificate-pending">Add the full certificate image in Portfolio Studio.</p>
            )}
          </div>
        </article>
      ))}
      {!certifications.length && <div className="card empty"><p>Add certificates in Portfolio Studio to display them here.</p></div>}
    </div>
  );
}
