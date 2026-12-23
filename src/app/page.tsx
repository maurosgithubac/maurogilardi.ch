import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SeoPageJsonLd } from "@/components/seo-page-json-ld";
import { HomeHero } from "@/components/home/home-hero";
import { IntroSection } from "@/components/home/intro-section";
import { RankStack } from "@/components/home/rank-stack";
import { PuttSection } from "@/components/home/putt-section";
import { PartnerSection } from "@/components/home/partner-section";
import { FaqSection, type FlipCard } from "@/components/home/faq-section";
import { JournalSection, NewsletterSection } from "@/components/home/journal-section";
import { ClubRing } from "@/components/scene/club-ring";
import { JourneyBall } from "@/components/scene/journey-ball";
import { PhotoTunnel } from "@/components/scene/photo-tunnel";
import { PressCrawl } from "@/components/scene/press-crawl";
import { aboutFaqItemsFlat } from "@/content/aboutFaq";
import type { HomePost } from "@/components/home/types";
import { visibleDemoPosts } from "@/content/demoPosts";
import { publishedAtOrBeforeIso } from "@/lib/blog/visible-posts";
import { LiveBanner } from "@/components/home/live-banner";
import { blogImageUrl } from "@/lib/storage-public-url";
import { HOME_PAGE_DESCRIPTION, homePageMetadata } from "@/lib/seo/page-metadata";
import { homeWebPageJsonLd } from "@/lib/seo/webpage-jsonld";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { PostRow } from "@/types/content";
import "@/styles/pages/home-neu.css";

/** Homepage inkl. nächster Termine — 1 h Cache: Beiträge erscheinen spätestens nach 1 h */
export const revalidate = 3600;

export const metadata = homePageMetadata;

type PostSource = Pick<PostRow, "id" | "slug" | "title" | "description" | "image_path" | "created_at">;

async function loadPosts(): Promise<HomePost[]> {
  let posts: PostSource[] = [];
  try {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from("posts")
      .select("id, slug, title, description, image_path, created_at")
      .eq("published", true)
      .lte("created_at", publishedAtOrBeforeIso())
      .order("created_at", { ascending: false })
      .limit(3);
    posts = (data as PostSource[]) ?? [];
  } catch {
    /* Supabase nicht konfiguriert oder Tabellen fehlen */
  }

  if (posts.length === 0) {
    posts = visibleDemoPosts().slice(0, 3);
  }

  return posts.map((post) => ({
    id: post.id,
    slug: post.slug,
    title: post.title,
    description: post.description,
    created_at: post.created_at,
    image_url: blogImageUrl(post.image_path),
  }));
}

/** Drei Fragen für Leute, die Golf nicht kennen. Text aus content/aboutFaq.ts, ohne Auszeichnung. */
const FAQ_CARDS: FlipCard[] = ["Was ist Golf in Kürze?", "Was ist die Pro Golf Tour?", "Was ist die SwissPGA?"].flatMap((question) => {
  const item = aboutFaqItemsFlat.find((i) => i.question === question);
  return item ? [{ question, answer: item.paragraphs[0].replace(/\*\*/g, "") }] : [];
});

export default async function Home() {
  const posts = await loadPosts();

  return (
    <div className="mg-page hn">
      <SeoPageJsonLd schema={homeWebPageJsonLd(HOME_PAGE_DESCRIPTION)} />
      <SiteHeader variant="overlay" />
      <LiveBanner />
      <main id="inhalt">
        <HomeHero />
        <IntroSection />
        <RankStack />
        <ClubRing
          title="Mein Bag."
          titleId="hn-bag-title"
          action={
            <Link href="/ueber-mich/equipment" className="mg-btn mg-btn--dark mg-btn--lg">
              Alle Schläger
            </Link>
          }
        />
        <PuttSection />
        <PartnerSection />
        <PhotoTunnel
          title="Unterwegs."
          titleId="hn-gallery-title"
          count={10}
          action={
            <Link href="/ueber-mich/gallerie" className="mg-btn mg-btn--light mg-btn--lg">
              Zur Galerie
            </Link>
          }
        />
        <JournalSection posts={posts} />
        <PressCrawl
          title="In den Medien."
          titleId="hn-press-title"
          count={8}
          action={
            <Link href="/ueber-mich/media" className="mg-btn mg-btn--dark mg-btn--lg">
              Alle Berichte
            </Link>
          }
        />
        <FaqSection cards={FAQ_CARDS} />
        <NewsletterSection />
        <JourneyBall />
      </main>
      <SiteFooter showContactForm={false} />
    </div>
  );
}
