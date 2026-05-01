import { useState } from "react";
import { Link } from "wouter";
import { useListBookings, useGetBookingSummary, ListBookingsStatus } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, MapPin, Clock, Loader2, ArrowRight, Activity } from "lucide-react";
import { format, parseISO } from "date-fns";

export default function BookingsPage() {
  const [statusFilter, setStatusFilter] = useState<ListBookingsStatus>("ALL");
  
  const { data: summary, isLoading: isLoadingSummary } = useGetBookingSummary();
  const { data: bookings, isLoading: isLoadingBookings } = useListBookings(
    { status: statusFilter === "ALL" ? undefined : statusFilter }
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case "BOOKED": return "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800";
      case "ATTENDED": return "bg-green-500/10 text-green-600 dark:text-green-400 border-green-200 dark:border-green-800";
      case "CANCELLED": return "bg-muted text-muted-foreground border-border";
      default: return "bg-muted text-muted-foreground";
    }
  };

  return (
    <div className="container max-w-4xl mx-auto px-4 py-8 pb-24 md:pb-8 flex-1 flex flex-col">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">My Bookings</h1>
        <p className="text-muted-foreground">Track your fitness journey</p>
      </div>

      {/* Summary Cards */}
      {!isLoadingSummary && summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-4 flex flex-col items-center justify-center text-center">
              <span className="text-3xl font-bold text-primary">{summary.upcomingCount}</span>
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider mt-1">Upcoming</span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex flex-col items-center justify-center text-center">
              <span className="text-3xl font-bold text-foreground">{summary.attendedCount}</span>
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider mt-1">Attended</span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex flex-col items-center justify-center text-center">
              <span className="text-3xl font-bold text-foreground">{summary.cancelledCount}</span>
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider mt-1">Cancelled</span>
            </CardContent>
          </Card>
          <Card className="bg-muted border-none">
            <CardContent className="p-4 flex flex-col items-center justify-center text-center">
              <span className="text-3xl font-bold text-foreground">{summary.creditsSpentThisMonth}</span>
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider mt-1">Cr Spent (Month)</span>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="ALL" onValueChange={(v) => setStatusFilter(v as ListBookingsStatus)} className="flex-1 flex flex-col">
        <TabsList className="grid w-full grid-cols-4 mb-6">
          <TabsTrigger value="ALL">All</TabsTrigger>
          <TabsTrigger value="BOOKED">Upcoming</TabsTrigger>
          <TabsTrigger value="ATTENDED">Attended</TabsTrigger>
          <TabsTrigger value="CANCELLED">Cancelled</TabsTrigger>
        </TabsList>

        <div className="flex-1">
          {isLoadingBookings ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : bookings?.length === 0 ? (
            <div className="text-center p-12 border border-dashed rounded-2xl bg-muted/10 flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <Calendar className="w-8 h-8 text-muted-foreground opacity-50" />
              </div>
              <h3 className="font-bold text-xl mb-2">No bookings found</h3>
              <p className="text-muted-foreground mb-6 max-w-sm">
                {statusFilter === "ALL" 
                  ? "You haven't booked any sessions yet. Discover gyms near you and get moving!" 
                  : `You don't have any ${statusFilter.toLowerCase()} sessions.`}
              </p>
              <Link href="/">
                <a className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2">
                  <Activity className="w-4 h-4 mr-2" />
                  Find a Session
                </a>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {bookings?.map((booking) => {
                const startTime = parseISO(booking.slot.startTime);
                const endTime = parseISO(booking.slot.endTime);
                const isUpcoming = booking.status === "BOOKED";

                return (
                  <Link key={booking.id} href={`/bookings/${booking.id}`}>
                    <Card className={`overflow-hidden cursor-pointer transition-all hover:shadow-md ${isUpcoming ? 'border-primary/30 hover:border-primary' : 'hover:border-border/80'}`}>
                      <div className="flex flex-col sm:flex-row">
                        <div className="w-full sm:w-[140px] h-32 sm:h-auto shrink-0 relative">
                          <img 
                            src={booking.facility.imageUrl || `${import.meta.env.BASE_URL}default-gym.png`}
                            alt={booking.facility.name} 
                            className={`w-full h-full object-cover ${booking.status === 'CANCELLED' ? 'grayscale opacity-60' : ''}`}
                            onError={(e) => { (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}default-gym.png`; }}
                          />
                        </div>
                        <CardContent className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                          <div className="flex justify-between items-start gap-4 mb-4 sm:mb-2">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <Badge variant="outline" className={getStatusColor(booking.status)}>
                                  {booking.status}
                                </Badge>
                                <span className="text-xs font-bold text-muted-foreground">{booking.creditsCharged} Cr</span>
                              </div>
                              <h3 className="font-bold text-lg leading-tight line-clamp-1">{booking.facility.name}</h3>
                            </div>
                            <div className="hidden sm:flex w-8 h-8 rounded-full bg-muted items-center justify-center shrink-0">
                              <ArrowRight className="w-4 h-4 text-muted-foreground" />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-sm">
                            <div className="flex items-center text-foreground font-medium">
                              <Calendar className="w-4 h-4 mr-2 text-primary/70" />
                              {format(startTime, "MMM d, yyyy")}
                            </div>
                            <div className="flex items-center text-muted-foreground">
                              <Clock className="w-4 h-4 mr-2" />
                              {format(startTime, "h:mm a")} - {format(endTime, "h:mm a")}
                            </div>
                            <div className="flex items-center text-muted-foreground col-span-2 sm:col-span-1 truncate">
                              <MapPin className="w-4 h-4 mr-2 shrink-0" />
                              <span className="truncate">{booking.facility.city}</span>
                            </div>
                          </div>
                        </CardContent>
                      </div>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </Tabs>
    </div>
  );
}
