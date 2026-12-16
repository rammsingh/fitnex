import { useEffect, useState, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { useGetBooking, useGetCheckinCode, useCancelBooking, getGetWalletQueryKey, getGetLedgerQueryKey, getListBookingsQueryKey, getGetMeQueryKey, getGetBookingSummaryQueryKey, getGetBookingQueryKey, getGetCheckinCodeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, MapPin, Clock, Calendar, QrCode, AlertCircle, Loader2, Info } from "lucide-react";
import { format, parseISO, differenceInMinutes, differenceInSeconds } from "date-fns";
import QRCode from "qrcode";

export default function BookingDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  
  const { data: booking, isLoading } = useGetBooking(id || "", {
    query: { queryKey: getGetBookingQueryKey(id || ""), enabled: !!id }
  });

  const startTime = booking ? parseISO(booking.slot.startTime) : new Date();
  const isUpcoming = booking?.status === "BOOKED";
  const minsToStart = differenceInMinutes(startTime, new Date());
  
  // Only show QR code if it's booked and within 30 minutes of starting, or in the future
  const shouldShowQr = isUpcoming && minsToStart <= 120; // Expanded to 2 hours for better UX

  const { data: checkinCode } = useGetCheckinCode(id || "", {
    query: { 
      queryKey: getGetCheckinCodeQueryKey(id || ""),
      enabled: !!id && shouldShowQr,
      refetchInterval: 5000, // Poll every 5s for rotation
    }
  });

  const cancelBooking = useCancelBooking();

  // Generate QR code when code changes
  useEffect(() => {
    if (checkinCode?.code) {
      QRCode.toDataURL(JSON.stringify({ bookingId: id, code: checkinCode.code }), {
        width: 300,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff'
        }
      })
      .then(url => setQrDataUrl(url))
      .catch(err => console.error("QR Code generation failed", err));
    }
  }, [checkinCode?.code, id]);

  // Countdown timer for code rotation
  useEffect(() => {
    if (!checkinCode?.expiresAt) return;
    
    const interval = setInterval(() => {
      const expires = parseISO(checkinCode.expiresAt);
      const secs = differenceInSeconds(expires, new Date());
      setCountdown(Math.max(0, secs));
    }, 1000);
    
    return () => clearInterval(interval);
  }, [checkinCode?.expiresAt]);

  const handleCancel = () => {
    cancelBooking.mutate({ id: id! }, {
      onSuccess: () => {
        toast({
          title: "Booking Cancelled",
          description: "Your session has been cancelled and credits refunded.",
        });
        
        // Invalidate queries
        queryClient.invalidateQueries({ queryKey: getGetBookingQueryKey(id!) });
        queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetLedgerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListBookingsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetBookingSummaryQueryKey() });
      },
      onError: (err: any) => {
        toast({
          title: "Cancellation Failed",
          description: err.message,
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

  if (!booking) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        <h2 className="text-xl font-bold">Booking not found</h2>
        <Button variant="link" onClick={() => setLocation("/bookings")}>Return to Bookings</Button>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "BOOKED": return "bg-blue-500/10 text-blue-600 border-none";
      case "ATTENDED": return "bg-green-500/10 text-green-600 border-none";
      case "CANCELLED": return "bg-muted text-muted-foreground border-none";
      default: return "bg-muted text-muted-foreground border-none";
    }
  };

  return (
    <div className="container max-w-3xl mx-auto px-4 py-6 md:py-10 pb-24 md:pb-10 flex-1">
      <Button 
        variant="ghost" 
        className="mb-6 -ml-4 text-muted-foreground"
        onClick={() => window.history.back()}
      >
        <ArrowLeft className="w-4 h-4 mr-2" /> Back
      </Button>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Left Column: Details */}
        <div className="flex-1 space-y-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Badge className={getStatusColor(booking.status)}>
                  {booking.status}
                </Badge>
                <span className="text-sm font-bold text-muted-foreground">ID: {booking.id.split('-')[0].toUpperCase()}</span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight">{booking.facility.name}</h1>
            </div>
          </div>

          <Card className="overflow-hidden border-none shadow-md">
            <div className="h-48 w-full relative">
              <img 
                src={booking.facility.imageUrl || `${import.meta.env.BASE_URL}default-gym.png`}
                alt={booking.facility.name} 
                className={`w-full h-full object-cover ${booking.status === 'CANCELLED' ? 'grayscale opacity-70' : ''}`}
                onError={(e) => { (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}default-gym.png`; }}
              />
              <div className="absolute top-4 right-4 bg-background/90 backdrop-blur-sm text-foreground font-bold px-3 py-1.5 rounded-lg shadow-sm">
                {booking.creditsCharged} Credits
              </div>
            </div>
            
            <CardContent className="p-6">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground font-medium">Date</p>
                    <p className="font-bold text-lg">{format(startTime, "EEEE, MMMM d, yyyy")}</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground font-medium">Time</p>
                    <p className="font-bold text-lg">
                      {format(startTime, "h:mm a")} - {format(parseISO(booking.slot.endTime), "h:mm a")}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground font-medium">Location</p>
                    <p className="font-bold text-base">{booking.facility.address}</p>
                    <p className="text-muted-foreground text-sm">{booking.facility.city}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={() => setLocation(`/support?bookingId=${id}`)}
            >
              Need Help with this Booking?
            </Button>
            {isUpcoming && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive hover:text-white">
                    Cancel Booking
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Cancel this session?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will cancel your booking for {booking.facility.name} on {format(startTime, "MMM d")}. 
                      Your {booking.creditsCharged} credits will be refunded to your wallet.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep Booking</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={handleCancel}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Yes, Cancel
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>

        {/* Right Column: Check-in / Status */}
        <div className="w-full md:w-80 shrink-0">
          <Card className={`h-full border-2 ${isUpcoming ? 'border-primary/20 bg-primary/5' : 'bg-muted'}`}>
            <CardHeader className="text-center pb-2">
              <CardTitle className="flex items-center justify-center gap-2">
                <QrCode className="w-5 h-5 text-primary" />
                Check-in
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center p-6 pt-2">
              {booking.status === "ATTENDED" ? (
                <div className="text-center space-y-4 py-8">
                  <div className="w-20 h-20 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mx-auto">
                    <QrCode className="w-10 h-10" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-green-600 dark:text-green-400">Checked In</h3>
                    <p className="text-sm text-muted-foreground">Hope you had a great workout!</p>
                  </div>
                </div>
              ) : booking.status === "CANCELLED" ? (
                <div className="text-center space-y-4 py-8">
                  <div className="w-20 h-20 bg-muted-foreground/20 text-muted-foreground rounded-full flex items-center justify-center mx-auto">
                    <AlertCircle className="w-10 h-10" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Cancelled</h3>
                    <p className="text-sm text-muted-foreground">Credits have been refunded.</p>
                  </div>
                </div>
              ) : shouldShowQr && qrDataUrl ? (
                <div className="w-full space-y-6 text-center animate-in zoom-in duration-300">
                  <div className="bg-white p-3 rounded-2xl shadow-sm border mx-auto max-w-[240px]">
                    <img src={qrDataUrl} alt="Check-in QR Code" className="w-full h-auto" />
                  </div>
                  
                  <div>
                    <p className="text-sm text-muted-foreground mb-1 uppercase tracking-wider font-bold">Or enter code at desk</p>
                    <div className="text-4xl font-mono font-bold tracking-widest text-primary bg-background py-3 rounded-xl border">
                      {checkinCode?.code}
                    </div>
                  </div>
                  
                  {countdown !== null && (
                    <p className="text-xs text-muted-foreground flex items-center justify-center">
                      <Clock className="w-3 h-3 mr-1" />
                      Code refreshes in {countdown}s
                    </p>
                  )}
                </div>
              ) : isUpcoming ? (
                <div className="text-center space-y-4 py-12 px-4 border border-dashed border-primary/30 rounded-xl bg-background/50">
                  <Info className="w-10 h-10 text-primary/60 mx-auto" />
                  <div>
                    <h3 className="font-bold mb-1">Check-in locked</h3>
                    <p className="text-sm text-muted-foreground">
                      Your QR code will appear here 2 hours before the session starts.
                    </p>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
