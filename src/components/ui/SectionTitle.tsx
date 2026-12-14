import Eyebrow from "./Eyebrow";

interface SectionTitleProps {
  eyebrow: string;
  title: string;
  copy?: string;
}

export default function SectionTitle({ eyebrow, title, copy }: SectionTitleProps) {
  return (
    <div className="section-title">
      <Eyebrow>{eyebrow}</Eyebrow>
      <div className="display section-heading">{title}</div>
      {copy && <p>{copy}</p>}
    </div>
  );
}
