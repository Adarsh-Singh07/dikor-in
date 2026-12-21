import OrderingGuide, { type GuideParams } from "@/components/OrderingGuide";

export const metadata = {
  title: "Size & photo guide",
  description:
    "Compare 5-inch and 6-inch pet miniatures and see example photos for the front, both profiles and the tail.",
  alternates: { canonical: "/size-and-photo-guide" },
};

export default function SizeAndPhotoGuide({ searchParams }: { searchParams: GuideParams }) {
  return <OrderingGuide params={searchParams} />;
}
