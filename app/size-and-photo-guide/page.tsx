import OrderingGuide, { type GuideParams } from "@/components/OrderingGuide";

export const metadata = {
  title: "Size & photo guide",
  description:
    "Compare 5-inch and 6-inch pet miniatures and see example photos for the front, both profiles and the tail.",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "Size & photo guide · DIKOR", "description": "Compare 5-inch and 6-inch pet miniatures and see example photos for the front, both profiles and the tail.", "url": "https://dikor.in/size-and-photo-guide", "images": ["/og/dikor-og.png"]},
  alternates: { canonical: "/size-and-photo-guide" },
};

export default async function SizeAndPhotoGuide({ searchParams: input }: { searchParams: Promise<GuideParams> }) {
  const searchParams=await input;
  return <OrderingGuide params={searchParams} />;
}
