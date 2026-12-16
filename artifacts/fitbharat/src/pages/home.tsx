import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useSearchFacilities, useGetFacilityStats, useGetFeaturedFacilities, getSearchFacilitiesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MapPin, Star, Navigation, Map as MapIcon, List as ListIcon, Activity, Search, X } from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { SearchFacilitiesType } from "@workspace/api-client-react";

// Fix leaflet icon issue
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const gymIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const yogaIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-violet.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const clubIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

function MapUpdater({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

export default function Home() {
  const [location, setLocation] = useState<{ lat: number, lon: number } | null>(null);
  const [filterType, setFilterType] = useState<SearchFacilitiesType | undefined>();
  const [nameSearch, setNameSearch] = useState("");
  const [viewMode, setViewMode] = useState<"MAP" | "LIST">("LIST");
  const [hoveredFacilityId, setHoveredFacilityId] = useState<string | null>(null);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({ lat: position.coords.latitude, lon: position.coords.longitude });
        },
        () => {
          // Fallback to Bengaluru
          setLocation({ lat: 12.9716, lon: 77.5946 });
        }
      );
    } else {
      setLocation({ lat: 12.9716, lon: 77.5946 });
    }
  }, []);

  const { data: stats } = useGetFacilityStats();
  
  // Use a default location if not yet fetched so the query runs (or we could disable it until location is set)
  const queryLat = location?.lat ?? 12.9716;
  const queryLon = location?.lon ?? 77.5946;

  const searchParams = { lat: queryLat, lon: queryLon, radiusKm: 5, type: filterType, name: nameSearch || undefined };
  const { data: facilities, isLoading: isLoadingFacilities } = useSearchFacilities(
    searchParams,
    { query: { queryKey: getSearchFacilitiesQueryKey(searchParams), enabled: !!location } }
  );

  const { data: featured } = useGetFeaturedFacilities();

  if (!location) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center animate-in fade-in">
        <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
          <Navigation className="w-8 h-8 animate-pulse" />
        </div>
        <h2 className="text-2xl font-bold mb-2">Finding your location...</h2>
        <p className="text-muted-foreground">We need your location to show facilities near you.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col w-full relative overflow-hidden">
      
      {/* Full-width content panel */}
      <div className={`w-full flex flex-col flex-1 bg-background ${viewMode === 'MAP' ? 'hidden' : 'flex'}`}>
        <div className="p-4 border-b space-y-3 shrink-0 bg-background/95 backdrop-blur-sm z-20 sticky top-0">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold tracking-tight">Discover</h1>
            <div className="flex bg-muted rounded-lg p-1">
              <button 
                onClick={() => setViewMode("LIST")} 
                className={`p-1.5 rounded-md transition-colors ${viewMode === 'LIST' ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}
              >
                <ListIcon className="w-4 h-4" />
              </button>
              <button 
                onClick={() => setViewMode("MAP")} 
                className={`p-1.5 rounded-md transition-colors ${viewMode === 'MAP' ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}
              >
                <MapIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
          
          {/* Always-accessible Name / Area Search Bar */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input
              value={nameSearch}
              onChange={(e) => setNameSearch(e.target.value)}
              placeholder="Search gym, yoga studio, or area…"
              className="pl-8 pr-8 h-9 text-sm"
            />
            {nameSearch && (
              <button
                onClick={() => setNameSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] bg-orange-50 border border-orange-200/80 rounded-lg px-3 py-1.5 text-orange-900 flex-wrap">
            <span>
              <strong>How Fitnex works:</strong> Top up Bharat Credits (₹10 = 1 Cr) → Book any partner slot → Check in via 30s QR pass.
            </span>
            <Link href="/support" className="font-semibold underline hover:text-orange-700">
              Need Help?
            </Link>
          </div>

          {stats && !nameSearch && (
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              <Badge variant="secondary" className="whitespace-nowrap font-medium text-xs py-1">
                <Activity className="w-3 h-3 mr-1" />
                {stats.slotsAvailableToday} Slots Today
              </Badge>
              <Badge variant="outline" className="whitespace-nowrap font-medium text-xs py-1">
                {stats.totalGyms} Gyms
              </Badge>
              <Badge variant="outline" className="whitespace-nowrap font-medium text-xs py-1">
                {stats.totalYoga} Yoga Studios
              </Badge>
            </div>
          )}

          <div className="flex gap-2">
            <Button 
              variant={filterType === undefined ? "default" : "outline"} 
              size="sm" 
              onClick={() => setFilterType(undefined)}
              className="flex-1"
            >
              All
            </Button>
            <Button 
              variant={filterType === "GYM" ? "default" : "outline"} 
              size="sm" 
              onClick={() => setFilterType("GYM")}
              className="flex-1"
            >
              Gyms
            </Button>
            <Button 
              variant={filterType === "YOGA" ? "default" : "outline"} 
              size="sm" 
              onClick={() => setFilterType("YOGA")}
              className="flex-1"
            >
              Yoga
            </Button>
            <Button 
              variant={filterType === "CLUB" ? "default" : "outline"} 
              size="sm" 
              onClick={() => setFilterType("CLUB")}
              className="flex-1"
            >
              Clubs
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 max-w-6xl mx-auto w-full">
          {(() => {
            const filteredFeatured = featured
              ? (filterType ? featured.filter(f => f.type === filterType) : featured)
              : [];
            if (!filteredFeatured.length) return null;
            return (
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Featured near you</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredFeatured.map(facility => (
                    <Link key={facility.id} href={`/facility/${facility.id}`}>
                      <Card className="overflow-hidden cursor-pointer hover:border-primary/50 hover:shadow-md transition-all">
                        <div className="h-40 bg-muted relative overflow-hidden">
                          <img
                            src={facility.imageUrl || `${import.meta.env.BASE_URL}default-gym.png`}
                            alt={facility.name}
                            className="w-full h-full object-cover"
                            onError={(e) => { (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}default-gym.png`; }}
                          />
                          <Badge className="absolute top-2 left-2 bg-black/50 backdrop-blur-md hover:bg-black/50 border-none text-white">
                            {facility.type}
                          </Badge>
                          <div className="absolute bottom-2 right-2 bg-background/90 backdrop-blur-sm text-xs font-bold px-2 py-1 rounded-md">
                            {facility.baseCreditCost} Cr
                          </div>
                        </div>
                        <CardContent className="p-3">
                          <div className="flex justify-between items-start mb-1">
                            <h3 className="font-bold truncate">{facility.name}</h3>
                            <div className="flex items-center text-sm font-medium shrink-0 ml-2">
                              <Star className="w-3 h-3 text-yellow-500 fill-yellow-500 mr-1" />
                              {facility.rating}
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground truncate">{facility.address}</p>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })()}

          <div className="space-y-3">
            <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">
              {(facilities?.length ?? 0) > 0 ? `${facilities?.length} Nearby` : "Nearby"}
            </h2>
            
            {isLoadingFacilities ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1,2,3,4,5,6].map(i => (
                  <div key={i} className="h-[120px] rounded-xl bg-muted animate-pulse" />
                ))}
              </div>
            ) : facilities?.length === 0 ? (
              <div className="text-center p-8 bg-muted/30 rounded-xl">
                <MapPin className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                <p className="font-medium">No facilities found</p>
                <p className="text-sm text-muted-foreground mt-1">Try expanding your search area</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-20 md:pb-4">
                {facilities?.map((facility, idx) => (
                  <Link key={facility.id} href={`/facility/${facility.id}`}>
                    <Card 
                      id={`facility-${facility.id}`}
                      className={`overflow-hidden transition-all duration-300 hover:shadow-md cursor-pointer
                        ${hoveredFacilityId === facility.id ? 'ring-2 ring-primary border-primary' : 'hover:border-primary/30'}
                      `}
                      style={{ animationDelay: `${idx * 50}ms` }}
                      onMouseEnter={() => setHoveredFacilityId(facility.id)}
                      onMouseLeave={() => setHoveredFacilityId(null)}
                    >
                      <div className="flex h-[120px]">
                        <div className="w-[120px] shrink-0 relative">
                          <img
                            src={facility.imageUrl || `${import.meta.env.BASE_URL}default-gym.png`}
                            alt={facility.name}
                            className="w-full h-full object-cover"
                            onError={(e) => { (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}default-gym.png`; }}
                          />
                          <Badge className="absolute top-2 left-2 bg-black/50 backdrop-blur-md border-none text-white scale-75 origin-top-left">
                            {facility.type}
                          </Badge>
                        </div>
                        <div className="flex-1 p-3 flex flex-col justify-between min-w-0">
                          <div>
                            <div className="flex justify-between items-start gap-2">
                              <h3 className="font-bold text-base leading-tight truncate">{facility.name}</h3>
                              <div className="flex items-center text-xs font-bold bg-primary/10 text-primary px-1.5 py-0.5 rounded shrink-0">
                                {facility.baseCreditCost} Cr
                              </div>
                            </div>
                            <p className="text-xs text-muted-foreground truncate mt-1">{facility.address}</p>
                            <p className="text-xs font-medium text-muted-foreground mt-1 flex items-center">
                              <MapPin className="w-3 h-3 mr-1" />
                              {facility.distanceKm?.toFixed(1)} km away
                            </p>
                          </div>
                          <div className="flex items-center gap-2 overflow-x-hidden text-xs text-muted-foreground mt-2">
                            <div className="flex items-center font-medium text-foreground shrink-0">
                              <Star className="w-3 h-3 text-yellow-500 fill-yellow-500 mr-1" />
                              {facility.rating}
                            </div>
                            <span className="opacity-50 shrink-0">•</span>
                            <span className="truncate">{facility.amenities.slice(0, 2).join(", ")}</span>
                          </div>
                        </div>
                      </div>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Map Panel — full screen overlay when toggled */}
      <div className={`absolute inset-0 z-30 bg-muted ${viewMode === 'MAP' ? 'block' : 'hidden'}`}>
        <MapContainer 
          center={[location.lat, location.lon]} 
          zoom={13} 
          style={{ height: '100%', width: '100%' }}
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />
          <MapUpdater center={[location.lat, location.lon]} />
          
          {/* User Location Marker */}
          <Marker position={[location.lat, location.lon]}>
            <Popup>You are here</Popup>
          </Marker>

          {facilities?.map(facility => (
            <Marker 
              key={facility.id}
              position={[facility.latitude, facility.longitude]}
              icon={facility.type === 'GYM' ? gymIcon : facility.type === 'CLUB' ? clubIcon : yogaIcon}
              eventHandlers={{
                click: () => {
                  setHoveredFacilityId(facility.id);
                  const el = document.getElementById(`facility-${facility.id}`);
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }
                  if (window.innerWidth < 768) {
                    setViewMode("LIST");
                  }
                },
                mouseover: () => setHoveredFacilityId(facility.id),
                mouseout: () => setHoveredFacilityId(null),
              }}
            >
              <Popup className="custom-popup">
                <div className="font-sans">
                  <p className="font-bold m-0 text-base">{facility.name}</p>
                  <p className="text-xs text-muted-foreground m-0">{facility.type} • {facility.baseCreditCost} Cr</p>
                  <Link href={`/facility/${facility.id}`}>
                    <Button size="sm" className="w-full mt-2 h-7 text-xs">View Details</Button>
                  </Link>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
        
        {/* Floating back-to-list button */}
        <div className="absolute top-4 left-4 z-[400]">
          <Button variant="secondary" onClick={() => setViewMode("LIST")} className="shadow-lg gap-2 rounded-full font-semibold">
            <ListIcon className="w-4 h-4" />
            Back to List
          </Button>
        </div>
      </div>
    </div>
  );
}
