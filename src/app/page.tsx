import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SeoPageJsonLd } from "@/components/seo-page-json-ld";
import { HomeHero } from "@/components/home/home-hero";
import { IntroSection } from "@/components/home/intro-section";
import { RankStack } from "@/components/home/rank-stack";
import { PuttSection } from "@/components/home/putt-section";
import { ThanksWall } from "@/components/home/thanks-wall";
import { PartnerSection } from "@/components/home/partner-section";
import { JournalSection } from "@/components/home/journal-section";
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
      .limit(4);
    posts = (data as PostSource[]) ?? [];
  } catch {
    /* Supabase nicht konfiguriert oder Tabellen fehlen */
  }

  if (posts.length === 0) {
    posts = visibleDemoPosts().slice(0, 4);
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
        <PuttSection />
        <ThanksWall />
        <PartnerSection />
        <JournalSection posts={posts} />
      </main>
      <SiteFooter />
    </div>
  );
}
