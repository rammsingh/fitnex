import { useState, useCallback, useEffect, useRef } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  useListMyFacilities,
  useCreateFacility,
  useListFacilitySlots,
  useCreateSlot,
  useDeleteSlot,
  getListMyFacilitiesQueryKey,
  getListFacilitySlotsQueryKey,
  type AdminFacility,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EarningsTab from "@/components/earnings-tab";
import { useToast } from "@/hooks/use-toast";
import {
  Building2,
  Plus,
  MapPin,
  Calendar,
  Users,
  Trash2,
  Loader2,
  ChevronRight,
  LocateFixed,
  Navigation,
} from "lucide-react";
import { format } from "date-fns";

const SAMPLE_IMAGES = [
  "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=70",
  "https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=900&q=70",
  "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?auto=format&fit=crop&w=900&q=70",
  "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=70",
];

// Fix default leaflet icon path (same fix as home.tsx)
const DefaultIcon = L.icon({
  iconUrl:       "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl:     "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize:      [25, 41],
  iconAnchor:    [12, 41],
  popupAnchor:   [1, -34],
  shadowSize:    [41, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

function DraggableMarker({
  lat,
  lon,
  onMove,
}: {
  lat: number;
  lon: number;
  onMove: (lat: number, lon: number) => void;
}) {
  const markerRef = useRef<L.Marker>(null);

  // Handle map clicks to reposition marker
  useMapEvents({
    click(e) {
      onMove(
        Math.round(e.latlng.lat * 1e6) / 1e6,
        Math.round(e.latlng.lng * 1e6) / 1e6,
      );
    },
  });

  return (
    <Marker
      position={[lat, lon]}
      draggable
      ref={markerRef}
      eventHandlers={{
        dragend() {
          const m = markerRef.current;
          if (!m) return;
          const p = m.getLatLng();
          onMove(
            Math.round(p.lat * 1e6) / 1e6,
            Math.round(p.lng * 1e6) / 1e6,
          );
        },
      }}
    />
  );
}

function MapUpdater({ lat, lon }: { lat: number; lon: number }) {
  const map = useMapEvents({});
  useEffect(() => {
    map.setView([lat, lon]);
  }, [lat, lon, map]);
  return null;
}

function NewFacilityDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createFacility = useCreateFacility();

  const [form, setForm] = useState({
    name: "",
    type: "GYM" as "GYM" | "YOGA" | "CLUB",
    address: "",
    city: "Bengaluru",
    latitude: "12.9716",
    longitude: "77.5946",
    baseCreditCost: "120",
    amenities: "Cardio, Strength, Lockers",
    imageUrl: SAMPLE_IMAGES[0],
  });
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  const detectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocError("Geolocation is not supported by your browser.");
      return;
    }
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude  * 1e6) / 1e6;
        const lon = Math.round(pos.coords.longitude * 1e6) / 1e6;
        setForm((f) => ({ ...f, latitude: String(lat), longitude: String(lon) }));
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === 1) setLocError("Location access denied. Please allow location permissions.");
        else if (err.code === 2) setLocError("Location unavailable. Enter coordinates manually.");
        else setLocError("Location timed out. Enter coordinates manually.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }, []);

  const mapLat = parseFloat(form.latitude) || 12.9716;
  const mapLon = parseFloat(form.longitude) || 77.5946;

  const submit = () => {
    createFacility.mutate(
      {
        data: {
          name: form.name.trim(),
          type: form.type,
          address: form.address.trim(),
          city: form.city.trim(),
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
          baseCreditCost: Math.max(10, Math.floor(Number(form.baseCreditCost) || 0)),
          amenities: form.amenities.split(",").map((a) => a.trim()).filter(Boolean),
          imageUrl: form.imageUrl,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Facility created", description: form.name });
          queryClient.invalidateQueries({ queryKey: getListMyFacilitiesQueryKey() });
          setOpen(false);
          onCreated();
          setForm((f) => ({ ...f, name: "", address: "" }));
        },
        onError: (err: any) => {
          toast({
            title: "Could not create facility",
            description: err?.message ?? "Please check the form",
            variant: "destructive",
          });
        },
      },
    );
  };

  const valid = form.name.trim().length >= 2 && form.address.trim().length >= 3;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="w-4 h-4 mr-2" /> Register Facility
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Register a new facility</DialogTitle>
          <DialogDescription>
            Add your gym or yoga studio to the Fitnex network.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Label>Facility name</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Iron Forge Indiranagar"
            />
          </div>
          <div>
            <Label>Type</Label>
            <Select
              value={form.type}
              onValueChange={(v) => setForm({ ...form, type: v as "GYM" | "YOGA" | "CLUB" })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="GYM">Gym</SelectItem>
                <SelectItem value="YOGA">Yoga Studio</SelectItem>
                <SelectItem value="CLUB">Club (Cricket, Football, etc.)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Base credit cost</Label>
            <Input
              type="number"
              min={10}
              value={form.baseCreditCost}
              onChange={(e) => setForm({ ...form, baseCreditCost: e.target.value })}
            />
          </div>
          <div className="md:col-span-2">
            <Label>Address</Label>
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Street, area"
            />
          </div>
          <div>
            <Label>City</Label>
            <Input
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>

          {/* ── Location section ── */}
          <div className="md:col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <Label>Location (Latitude / Longitude)</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={detectLocation}
                disabled={locating}
                className="flex items-center gap-1.5 border-orange-400 text-orange-700 hover:bg-orange-50"
              >
                {locating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="w-3.5 h-3.5" />
                )}
                {locating ? "Detecting…" : "Use My Location"}
              </Button>
            </div>

            {locError && (
              <p className="text-xs text-destructive flex items-center gap-1">
                <Navigation className="w-3 h-3 shrink-0" /> {locError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Latitude</Label>
                <Input
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  placeholder="e.g. 12.9716"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Longitude</Label>
                <Input
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                  placeholder="e.g. 77.5946"
                />
              </div>
            </div>

            {/* Live map preview */}
            <div className="rounded-lg overflow-hidden border border-orange-200" style={{ height: 200 }}>
              <MapContainer
                center={[mapLat, mapLon]}
                zoom={15}
                style={{ height: "100%", width: "100%" }}
                zoomControl={false}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution="© OpenStreetMap"
                />
                <MapUpdater lat={mapLat} lon={mapLon} />
                <DraggableMarker
                  lat={mapLat}
                  lon={mapLon}
                  onMove={(lat, lon) =>
                    setForm((f) => ({
                      ...f,
                      latitude:  String(lat),
                      longitude: String(lon),
                    }))
                  }
                />
              </MapContainer>
            </div>
            <p className="text-[11px] text-muted-foreground text-center">
              Tap the map or drag the pin to fine-tune the facility location
            </p>
          </div>
          <div className="md:col-span-2">
            <Label>Amenities (comma-separated)</Label>
            <Input
              value={form.amenities}
              onChange={(e) => setForm({ ...form, amenities: e.target.value })}
            />
          </div>
          <div className="md:col-span-2">
            <Label>Cover image</Label>
            <div className="grid grid-cols-4 gap-2 mt-2">
              {SAMPLE_IMAGES.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setForm({ ...form, imageUrl: url })}
                  className={`aspect-video rounded-md overflow-hidden border-2 transition ${
                    form.imageUrl === url ? "border-primary" : "border-transparent"
                  }`}
                >
                  <img src={url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!valid || createFacility.isPending}>
            {createFacility.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : null}
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SlotManager({
  facilityId,
  baseCreditCost,
}: {
  facilityId: string;
  baseCreditCost: number;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const slotsQuery = useListFacilitySlots(facilityId);
  const createSlot = useCreateSlot();
  const deleteSlot = useDeleteSlot();

  const today = new Date();
  const defaultStart = new Date(today.getTime() + 60 * 60 * 1000);
  defaultStart.setMinutes(0, 0, 0);
  const defaultEnd = new Date(defaultStart.getTime() + 60 * 60 * 1000);

  const toLocal = (d: Date) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

  const [form, setForm] = useState({
    startTime: toLocal(defaultStart),
    endTime: toLocal(defaultEnd),
    totalCapacity: "15",
    creditCost: String(baseCreditCost),
  });

  const handleAdd = () => {
    createSlot.mutate(
      {
        id: facilityId,
        data: {
          startTime: new Date(form.startTime).toISOString(),
          endTime: new Date(form.endTime).toISOString(),
          totalCapacity: Math.max(1, Math.floor(Number(form.totalCapacity) || 0)),
          creditCost: Math.max(1, Math.floor(Number(form.creditCost) || 0)),
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Slot added" });
          queryClient.invalidateQueries({ queryKey: getListFacilitySlotsQueryKey(facilityId) });
          queryClient.invalidateQueries({ queryKey: getListMyFacilitiesQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Could not add slot",
            description: err?.message ?? "Check the times",
            variant: "destructive",
          });
        },
      },
    );
  };

  const handleDelete = (slotId: string) => {
    deleteSlot.mutate(
      { id: slotId },
      {
        onSuccess: () => {
          toast({ title: "Slot deleted" });
          queryClient.invalidateQueries({ queryKey: getListFacilitySlotsQueryKey(facilityId) });
          queryClient.invalidateQueries({ queryKey: getListMyFacilitiesQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Could not delete",
            description: err?.message ?? "Slot may have active bookings",
            variant: "destructive",
          });
        },
      },
    );
  };

  const slots = (slotsQuery.data ?? [])
    .slice()
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const now = new Date();

  return (
    <div className="space-y-4 pt-4 border-t">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
        <div className="col-span-2">
          <Label className="text-xs">Start</Label>
          <Input
            type="datetime-local"
            value={form.startTime}
            onChange={(e) => setForm({ ...form, startTime: e.target.value })}
          />
        </div>
        <div className="col-span-2">
          <Label className="text-xs">End</Label>
          <Input
            type="datetime-local"
            value={form.endTime}
            onChange={(e) => setForm({ ...form, endTime: e.target.value })}
          />
        </div>
        <div>
          <Label className="text-xs">Capacity</Label>
          <Input
            type="number"
            min={1}
            value={form.totalCapacity}
            onChange={(e) => setForm({ ...form, totalCapacity: e.target.value })}
          />
        </div>
        <div>
          <Label className="text-xs">Credits</Label>
          <Input
            type="number"
            min={1}
            value={form.creditCost}
            onChange={(e) => setForm({ ...form, creditCost: e.target.value })}
          />
        </div>
        <Button
          onClick={handleAdd}
          disabled={createSlot.isPending}
          className="col-span-2 md:col-span-1"
        >
          {createSlot.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <Plus className="w-4 h-4 mr-1" /> Add slot
            </>
          )}
        </Button>
      </div>

      {slotsQuery.isLoading ? (
        <div className="text-center py-4 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
          Loading slots…
        </div>
      ) : slots.length === 0 ? (
        <div className="text-center py-6 text-muted-foreground text-sm">
          No slots yet. Add your first session above.
        </div>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {slots.map((slot) => {
            const isPast = new Date(slot.endTime) < now;
            const isFull = slot.currentOccupancy >= slot.totalCapacity;
            return (
              <div
                key={slot.id}
                className={`flex items-center justify-between p-3 rounded-lg border ${
                  isPast ? "opacity-60 bg-muted/40" : "bg-card"
                }`}
              >
                <div>
                  <div className="font-medium text-sm">
                    {format(new Date(slot.startTime), "EEE, dd MMM • h:mm a")} –{" "}
                    {format(new Date(slot.endTime), "h:mm a")}
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-3 mt-1">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" /> {slot.currentOccupancy}/{slot.totalCapacity}
                    </span>
                    <span>{slot.creditCost} credits</span>
                    {isPast && <Badge variant="secondary" className="text-[10px]">Past</Badge>}
                    {isFull && !isPast && <Badge variant="destructive" className="text-[10px]">Full</Badge>}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(slot.id)}
                  disabled={slot.currentOccupancy > 0}
                  title={
                    slot.currentOccupancy > 0
                      ? "Cannot delete — has active bookings"
                      : "Delete slot"
                  }
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  const facilitiesQuery = useListMyFacilities();
  const [expanded, setExpanded] = useState<string | null>(null);

  const facilities = facilitiesQuery.data ?? [];

  return (
    <div className="container max-w-5xl mx-auto px-4 py-6 pb-24 md:pb-6 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Partner Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Manage your Fitnex-listed facilities, slots, and payouts.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/support?audience=PARTNER">
            <Button variant="outline">Support & Disputes</Button>
          </Link>
          <NewFacilityDialog onCreated={() => facilitiesQuery.refetch()} />
        </div>
      </div>

      <Tabs defaultValue="facilities">
        <TabsList>
          <TabsTrigger value="facilities">Facilities & Slots</TabsTrigger>
          <TabsTrigger value="earnings">Earnings & Payouts</TabsTrigger>
        </TabsList>

        <TabsContent value="facilities" className="space-y-6 mt-4">
          <FacilitiesContent
            facilitiesQuery={facilitiesQuery}
            facilities={facilities}
            expanded={expanded}
            setExpanded={setExpanded}
          />
        </TabsContent>

        <TabsContent value="earnings" className="mt-4">
          <EarningsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function FacilitiesContent({
  facilitiesQuery,
  facilities,
  expanded,
  setExpanded,
}: {
  facilitiesQuery: ReturnType<typeof useListMyFacilities>;
  facilities: AdminFacility[];
  expanded: string | null;
  setExpanded: (v: string | null) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              My Facilities
            </CardTitle>
            <Building2 className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{facilities.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Upcoming Slots
            </CardTitle>
            <Calendar className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {facilities.reduce((sum, f) => sum + f.upcomingSlotsCount, 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Bookings
            </CardTitle>
            <Users className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {facilities.reduce((sum, f) => sum + f.bookingsCount, 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      {facilitiesQuery.isLoading ? (
        <div className="py-12 text-center text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin inline mr-2" />
          Loading your facilities…
        </div>
      ) : facilities.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center">
            <Building2 className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="font-semibold text-lg">You don't manage any facilities yet</h3>
            <CardDescription className="mt-2 mb-6">
              Register your first gym or yoga studio to start accepting Fitnex bookings.
            </CardDescription>
            <div className="flex items-center gap-2 flex-wrap">
          <Link href="/support?audience=PARTNER">
            <Button variant="outline">Support & Disputes</Button>
          </Link>
          <NewFacilityDialog onCreated={() => facilitiesQuery.refetch()} />
        </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {facilities.map((f) => {
            const isOpen = expanded === f.id;
            return (
              <Card key={f.id} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : f.id)}
                  className="w-full text-left"
                >
                  <div className="flex items-stretch">
                    <div className="w-32 h-32 shrink-0">
                      <img
                        src={f.imageUrl || `${import.meta.env.BASE_URL}default-gym.png`}
                        alt={f.name}
                        className="w-full h-full object-cover"
                        onError={(e) => { (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}default-gym.png`; }}
                      />
                    </div>
                    <div className="flex-1 p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-lg truncate">{f.name}</h3>
                          <Badge variant={f.type === "GYM" ? "default" : f.type === "CLUB" ? "outline" : "secondary"}>
                            {f.type === "GYM" ? "Gym" : f.type === "YOGA" ? "Yoga" : "Club"}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 shrink-0" /> {f.address}, {f.city}
                        </p>
                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                          <span>
                            <strong className="text-foreground">{f.upcomingSlotsCount}</strong> upcoming
                          </span>
                          <span>
                            <strong className="text-foreground">{f.bookingsCount}</strong> bookings
                          </span>
                          <span>
                            <strong className="text-foreground">{f.baseCreditCost}</strong> credits/session
                          </span>
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-5 h-5 text-muted-foreground transition-transform ${
                          isOpen ? "rotate-90" : ""
                        }`}
                      />
                    </div>
                  </div>
                </button>
                {isOpen && (
                  <CardContent className="pb-6">
                    <SlotManager facilityId={f.id} baseCreditCost={f.baseCreditCost} />
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
