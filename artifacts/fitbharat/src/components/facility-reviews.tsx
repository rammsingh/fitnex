import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Star, ShieldCheck } from "lucide-react";

export default function FacilityReviews({ facilityId }: { facilityId: string }) {
  const { toast } = useToast();
  const [reviews, setReviews] = useState<any[]>([]);
  const [eligibleIds, setEligibleIds] = useState<string[]>([]);
  const [bookingId, setBookingId] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const r = await fetch(`/api/facilities/${facilityId}/reviews`, { credentials: "include" });
    if (r.ok) {
      const d = await r.json();
      setReviews(d.reviews ?? []);
      setEligibleIds(d.eligibleBookingIds ?? []);
      if (d.eligibleBookingIds?.length > 0) setBookingId(d.eligibleBookingIds[0]);
    }
  };

  useEffect(() => {
    load();
  }, [facilityId]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingId || comment.trim().length < 4) return;
    setSubmitting(true);
    try {
      const r = await fetch(`/api/facilities/${facilityId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ bookingId, rating, comment: comment.trim() }),
      });
      if (r.ok) {
        toast({ title: "Verified Review Published!" });
        setComment("");
        load();
      } else {
        const d = await r.json();
        toast({ title: "Cannot submit review", description: d.error, variant: "destructive" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="mt-6">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-lg flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            Verified Session Reviews ({reviews.length})
          </CardTitle>
          <Badge variant="outline" className="text-xs border-emerald-200 text-emerald-700 bg-emerald-50">
            ATTENDED Check-in Required
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {eligibleIds.length > 0 && (
          <form onSubmit={submitReview} className="p-3.5 rounded-lg border bg-emerald-50/40 space-y-2.5">
            <div className="text-xs font-semibold text-emerald-900">
              You completed a verified check-in here — share your experience:
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Select value={String(rating)} onValueChange={(v) => setRating(Number(v))}>
                <SelectTrigger className="w-32 h-8 text-xs bg-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5 ★ Excellent</SelectItem>
                  <SelectItem value="4">4 ★ Very Good</SelectItem>
                  <SelectItem value="3">3 ★ Average</SelectItem>
                  <SelectItem value="2">2 ★ Poor</SelectItem>
                  <SelectItem value="1">1 ★ Very Poor</SelectItem>
                </SelectContent>
              </Select>
              <Select value={bookingId} onValueChange={setBookingId}>
                <SelectTrigger className="w-48 h-8 text-xs bg-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {eligibleIds.map((bid) => (
                    <SelectItem key={bid} value={bid}>Booking {bid.slice(0, 8).toUpperCase()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Textarea
              rows={2}
              className="bg-white text-xs"
              placeholder="Share cleanliness, equipment quality, and trainer experience..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <Button size="sm" type="submit" disabled={submitting || comment.trim().length < 4}>
              Post Verified Review
            </Button>
          </form>
        )}

        {reviews.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No verified reviews yet. Reviews appear only after members check in with their QR pass.
          </p>
        ) : (
          <div className="space-y-3">
            {reviews.map((rev) => (
              <div key={rev.id} className="border-b pb-3 last:border-0 last:pb-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">{rev.reviewerName}</span>
                  <span className="flex items-center gap-1 text-amber-600 font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> {rev.rating}/5
                  </span>
                </div>
                <p className="text-sm text-gray-700 mt-1">{rev.comment}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
