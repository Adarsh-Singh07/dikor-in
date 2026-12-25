import { limitRequest } from "@/lib/rate-limit";

type Review = {
  rating?: number;
  text?: {text?: string};
  authorAttribution?: {displayName?: string; uri?: string};
  relativePublishTimeDescription?: string;
};

export async function GET(req: Request) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  const unavailable = () => new Response(null, {status:204});
  if (!key) return unavailable();
  const limited = await limitRequest(req, "google-reviews", 12, 600);
  if (limited) return limited;
  try {
    const response = await fetch("https://places.googleapis.com/v1/places/ChIJr8ErDwNZGjkRoO-mwZ4T_UI?languageCode=en", {
      headers: {"X-Goog-Api-Key":key,"X-Goog-FieldMask":"reviews,rating,userRatingCount"},
      cache:"no-store", signal:AbortSignal.timeout(4000)
    });
    if (!response.ok) return unavailable();
    const place = await response.json();
    const reviews = (place.reviews as Review[]).flatMap(r=>{
      const quote = r.text?.text;
      const handle = r.authorAttribution?.displayName;
      if (!quote || !handle || !r.rating) return [];
      return [{quote, handle, rating:r.rating, context:"Google", date:r.relativePublishTimeDescription || "",
        profile:r.authorAttribution?.uri?.startsWith("https://") ? r.authorAttribution.uri : undefined}];
    });
    return Response.json({reviews,rating:place.rating,count:place.userRatingCount},{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return unavailable();
  }
}
