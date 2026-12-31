/** One question at a time, in the middle of the page. */
export const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <main id="content" className="row-start-3 px-side py-[clamp(28px,6vw,72px)]">
    <div className="mx-auto grid max-w-115 gap-5">
      <h1 className="text-[clamp(38px,6vw,60px)]">{title}</h1>
      {children}
    </div>
  </main>
);
