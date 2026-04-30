import { useState } from "react";
import { CheckCircle2, Building2, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { usePartnerRegister } from "@workspace/api-client-react";
import { useSearch } from "wouter";

export default function PartnerRegisterPage() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const refLeadId = params.get("ref") ?? undefined;

  const [form, setForm] = useState({
    facilityName: "",
    ownerName:    "",
    email:        "",
    phone:        "",
    type:         "GYM" as "GYM" | "YOGA" | "CLUB",
    address:      "",
    city:         "",
    pincode:      "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const register = usePartnerRegister();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    register.mutate(
      { data: { ...form, refLeadId } },
      {
        onSuccess: () => setSubmitted(true),
        onError:   () => setError("Something went wrong. Please try again."),
      }
    );
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-yellow-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full shadow-lg border-2 border-green-300">
          <CardContent className="py-12 text-center">
            <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-green-800 mb-2">Registration Received!</h2>
            <p className="text-muted-foreground">
              Thank you for your interest in FitBharat. Our team will review your application and contact you within <strong>24 hours</strong>.
            </p>
            <div className="mt-6 p-4 bg-green-50 rounded-lg border border-green-200 text-sm text-green-800">
              📧 A confirmation will be sent to <strong>{form.email}</strong>.<br />
              📞 Our sales team will also reach you at <strong>{form.phone}</strong>.
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-yellow-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-orange-500 to-amber-500 text-white py-10 px-4 text-center">
        <div className="max-w-2xl mx-auto">
          <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-bold mb-2">Join FitBharat Network</h1>
          <p className="opacity-90 text-lg">Connect your facility to thousands of fitness enthusiasts across India</p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Benefits */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {[
            { emoji: "📈", title: "More Customers", desc: "Get discovered by FitBharat users searching near you" },
            { emoji: "💳", title: "Guaranteed Payments", desc: "Credit settlements for every booking — zero chargebacks" },
            { emoji: "📊", title: "Analytics Dashboard", desc: "Real-time bookings, occupancy & earnings reports" },
          ].map(({ emoji, title, desc }) => (
            <div key={title} className="bg-white rounded-xl p-4 shadow-sm border border-orange-100 text-center">
              <div className="text-2xl mb-2">{emoji}</div>
              <div className="font-semibold text-sm">{title}</div>
              <div className="text-xs text-muted-foreground mt-1">{desc}</div>
            </div>
          ))}
        </div>

        {/* Registration Form */}
        <Card className="shadow-lg border-2 border-orange-200">
          <CardHeader>
            <CardTitle className="text-xl">Partner Registration Form</CardTitle>
            <p className="text-sm text-muted-foreground">Fill in your facility details below. Takes less than 2 minutes.</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Facility Name *</Label>
                  <Input
                    required
                    value={form.facilityName}
                    onChange={(e) => setForm({ ...form, facilityName: e.target.value })}
                    placeholder="e.g. Fit Zone Gym"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Facility Type *</Label>
                  <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as "GYM" | "YOGA" | "CLUB" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GYM">Gym</SelectItem>
                      <SelectItem value="YOGA">Yoga Studio</SelectItem>
                      <SelectItem value="CLUB">Club (Cricket, Football, etc.)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Owner / Manager Name *</Label>
                  <Input
                    required
                    value={form.ownerName}
                    onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                    placeholder="Your full name"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Business Email *</Label>
                  <Input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="owner@yourfacility.com"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Phone Number *</Label>
                  <Input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                    placeholder="10-digit mobile number"
                    maxLength={10}
                  />
                </div>
                <div className="space-y-1">
                  <Label>City *</Label>
                  <Input
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="e.g. Bengaluru"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Pin Code *</Label>
                  <Input
                    required
                    value={form.pincode}
                    onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                    placeholder="6-digit pin code"
                    maxLength={6}
                  />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <Label>Full Address *</Label>
                  <Input
                    required
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Building, street, area"
                  />
                </div>
              </div>

              {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{error}</p>
              )}

              <Button
                type="submit"
                className="w-full h-11 text-base bg-orange-500 hover:bg-orange-600 text-white"
                disabled={register.isPending}
              >
                {register.isPending
                  ? <><Loader2 className="w-5 h-5 animate-spin mr-2" /> Submitting…</>
                  : "Submit Registration →"
                }
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                By submitting, you agree to FitBharat's partner terms. Our team will verify and activate your listing.
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
