import { useParams, useLocation } from "wouter";
import { useGetFacility, useReserveBooking, getGetWalletQueryKey, getGetLedgerQueryKey, getListBookingsQueryKey, getGetMeQueryKey, getGetBookingSummaryQueryKey, getGetFacilityQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, MapPin, Star, Clock, Users, Zap, Loader2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import FacilityReviews from "@/components/facility-reviews";

export default function FacilityDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data, isLoading } = useGetFacility(id || "", {
    query: { queryKey: getGetFacilityQueryKey(id || ""), enabled: !!id }
  });

  const reserveBooking = useReserveBooking();

  const handleBook = (slotId: string) => {
    reserveBooking.mutate({ data: { slotId } }, {
      onSuccess: (booking) => {
        toast({
          title: "Booking Confirmed!",
          description: "Your session has been booked successfully.",
        });
        
        // Invalidate queries
        queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetLedgerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListBookingsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetBookingSummaryQueryKey() });
        
        // Navigate to booking detail
        setLocation(`/bookings/${booking.id}`);
      },
      onError: (err: any) => {
        toast({
          title: "Booking Failed",
          description: err.message || "Not enough credits or slot full",
          variant: "destructive"
        });
      }
    });
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        <h2 className="text-xl font-bold">Facility not found</h2>
        <Button variant="link" onClick={() => setLocation("/")}>Return Home</Button>
      </div>
    );
  }

  const { facility, slots } = data;

  return (
    <div className="flex-1 flex flex-col pb-20 md:pb-0">
      {/* Hero Section */}
      <div className="relative h-[30vh] md:h-[40vh] w-full bg-muted">
        <img 
          src={facility.imageUrl || `${import.meta.env.BASE_URL}default-gym.png`}
          alt={facility.name} 
          className="w-full h-full object-cover"
          onError={(e) => { (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}default-gym.png`; }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        
        <div className="absolute top-4 left-4 z-10">
          <Button 
            variant="secondary" 
            size="icon" 
            className="rounded-full bg-black/40 backdrop-blur-md text-white border-none hover:bg-black/60"
            onClick={() => window.history.back()}
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </div>

        <div className="absolute bottom-0 left-0 w-full p-4 md:p-8 text-white z-10">
          <div className="max-w-5xl mx-auto">
            <Badge className="bg-primary hover:bg-primary text-primary-foreground border-none mb-3">
              {facility.type}
            </Badge>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight mb-2">
              {facility.name}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-sm md:text-base font-medium opacity-90">
              <span className="flex items-center">
                <Star className="w-4 h-4 text-yellow-400 fill-yellow-400 mr-1" />
                {facility.rating}
              </span>
              <span className="flex items-center">
                <MapPin className="w-4 h-4 mr-1" />
                {facility.address}, {facility.city}
              </span>
              {facility.distanceKm && (
                <span className="bg-white/20 px-2 py-1 rounded-md backdrop-blur-md text-xs">
                  {facility.distanceKm.toFixed(1)} km away
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container max-w-5xl mx-auto px-4 py-8 flex flex-col md:flex-row gap-8">
        {/* Left Column: Info */}
        <div className="w-full md:w-1/3 space-y-8">
          <section>
            <h3 className="text-lg font-bold mb-4 flex items-center">
              <Zap className="w-5 h-5 mr-2 text-primary" />
              Amenities
            </h3>
            <div className="flex flex-wrap gap-2">
              {facility.amenities.map((amenity, i) => (
                <Badge key={i} variant="secondary" className="px-3 py-1.5 bg-muted/50">
                  {amenity}
                </Badge>
              ))}
            </div>
          </section>

          <section className="bg-primary/5 rounded-2xl p-6 border border-primary/10">
            <h3 className="font-bold text-primary mb-2">About Fitnex Sessions</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Booking a session guarantees your spot. You can cancel up to 2 hours before the start time for a full refund. Show your QR code at the front desk when you arrive.
            </p>
          </section>
        </div>

        {/* Right Column: Slots */}
        <div className="w-full md:w-2/3">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold">Today's Sessions</h2>
            <div className="text-sm font-medium text-muted-foreground flex items-center bg-muted px-3 py-1 rounded-full">
              <Clock className="w-4 h-4 mr-2" />
              {format(new Date(), "MMM d, yyyy")}
            </div>
          </div>

          <div className="space-y-4">
            {slots.length === 0 ? (
              <div className="text-center p-12 border border-dashed rounded-2xl bg-muted/10">
                <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                <h3 className="font-bold text-lg">No slots available</h3>
                <p className="text-muted-foreground">Check back tomorrow for new sessions.</p>
              </div>
            ) : (
              slots.map((slot) => {
                const isFull = slot.currentOccupancy >= slot.totalCapacity;
                const startTime = parseISO(slot.startTime);
                const endTime = parseISO(slot.endTime);
                const isPast = new Date() > startTime;
                const disabled = isFull || isPast;

                return (
                  <Card key={slot.id} className={`overflow-hidden transition-all ${disabled ? 'opacity-60 bg-muted/50' : 'hover:border-primary/50'}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center p-4 gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-1">
                          <h4 className="text-xl font-bold text-foreground">
                            {format(startTime, "h:mm a")}
                          </h4>
                          <span className="text-muted-foreground text-sm font-medium">
                            - {format(endTime, "h:mm a")}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center">
                            <Users className="w-4 h-4 mr-1" />
                            {slot.currentOccupancy} / {slot.totalCapacity} Booked
                          </span>
                          {isFull && <span className="text-destructive font-bold text-xs bg-destructive/10 px-2 py-0.5 rounded">FULL</span>}
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between sm:flex-col sm:items-end gap-3 border-t sm:border-t-0 sm:border-l pt-3 sm:pt-0 sm:pl-4">
                        <div className="font-bold text-lg text-primary text-right">
                          {slot.creditCost} <span className="text-sm text-muted-foreground font-medium">Credits</span>
                        </div>
                        <Button 
                          onClick={() => handleBook(slot.id)}
                          disabled={disabled || reserveBooking.isPending}
                          className="w-32 font-bold"
                        >
                          {reserveBooking.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : disabled ? "Unavailable" : "Book Now"}
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </div>

          <FacilityReviews facilityId={facility.id} />
        </div>
      </div>
    </div>
  );
}
