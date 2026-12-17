import Image from "next/image";
import { FUN_FACTS } from "@/data/portfolio";

export function FunFactsSection() {
  if (FUN_FACTS.length === 0) {
    return null;
  }

  return (
    <section
      id="fun-facts"
      aria-labelledby="fun-facts-heading"
      className="bg-background py-24 sm:py-28"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-5 sm:px-8">
        <h2 id="fun-facts-heading" className="section-title text-foreground">
          Away from the terminal
        </h2>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {FUN_FACTS.map((fact) => (
            <article key={fact.id} className="flex flex-col gap-3 border-t border-border pt-6">
              {fact.photoSrc ? (
                <Image
                  src={fact.photoSrc}
                  alt={fact.photoAlt ?? fact.prompt}
                  width={800}
                  height={600}
                  className="aspect-[4/3] h-auto w-full rounded-2xl object-cover"
                />
              ) : null}
              <h3 className="text-base font-semibold text-foreground">{fact.prompt}</h3>
              <p className="prose-measure m-0 text-base text-muted-foreground">
                {fact.answer}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
