import { useState } from "react";
import { Copy, Check, Plus, Tag, Megaphone, Percent, Users, BarChart2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface PromoCode {
  code: string;
  discount: number;
  type: "PERCENT" | "FLAT";
  maxUses: number;
  used: number;
  expiresIn: string;
  status: "ACTIVE" | "PAUSED" | "EXPIRED";
}

const SEED_CODES: PromoCode[] = [
  { code: "FITBHARAT50", discount: 50, type: "FLAT", maxUses: 500, used: 134, expiresIn: "30 days", status: "ACTIVE" },
  { code: "WELCOME20",   discount: 20, type: "PERCENT", maxUses: 1000, used: 312, expiresIn: "60 days", status: "ACTIVE" },
  { code: "YOGA10",      discount: 10, type: "FLAT", maxUses: 200, used: 200, expiresIn: "—", status: "EXPIRED" },
  { code: "SUMMER25",    discount: 25, type: "PERCENT", maxUses: 300, used: 88, expiresIn: "15 days", status: "PAUSED" },
];

const STATUS_BADGE: Record<string, string> = {
  ACTIVE:  "bg-green-100 text-green-800 border-green-300",
  PAUSED:  "bg-yellow-100 text-yellow-800 border-yellow-300",
  EXPIRED: "bg-gray-200 text-gray-600 border-gray-300",
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="p-1.5 rounded hover:bg-yellow-200 transition-colors"
      title="Copy code"
    >
      {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
    </button>
  );
}

function generateCode(prefix: string, discount: number, type: string) {
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const tag = type === "PERCENT" ? `${discount}PCT` : `${discount}CR`;
  return `${prefix.toUpperCase()}${tag}${suffix}`;
}

export default function MarketingPage() {
  const [codes, setCodes] = useState<PromoCode[]>(SEED_CODES);
  const [prefix, setPrefix] = useState("FITBHARAT");
  const [discount, setDiscount] = useState("50");
  const [discountType, setDiscountType] = useState<"FLAT" | "PERCENT">("FLAT");
  const [maxUses, setMaxUses] = useState("100");
  const [generating, setGenerating] = useState(false);
  const [lastGenerated, setLastGenerated] = useState("");

  const handleGenerate = () => {
    setGenerating(true);
    setTimeout(() => {
      const code = generateCode(prefix, Number(discount), discountType);
      const newCode: PromoCode = {
        code,
        discount: Number(discount),
        type: discountType,
        maxUses: Number(maxUses),
        used: 0,
        expiresIn: "30 days",
        status: "ACTIVE",
      };
      setCodes((c) => [newCode, ...c]);
      setLastGenerated(code);
      setGenerating(false);
    }, 600);
  };

  const totalActiveUses = codes
    .filter((c) => c.status === "ACTIVE")
    .reduce((a, c) => a + c.used, 0);
  const activeCodes = codes.filter((c) => c.status === "ACTIVE").length;

  return (
    <div className="container max-w-5xl mx-auto px-4 py-6 space-y-8">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Marketing Hub</h1>
          <p className="text-muted-foreground mt-1">
            Generate promo codes, run campaigns, and track redemption
          </p>
        </div>
        <Badge variant="outline" className="text-xs border-yellow-500 text-yellow-800">
          Phase 1 Pilot · Campaign Tools
        </Badge>
      </div>

      {/* ── KPI strip ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { icon: Tag,       label: "Active Codes",     value: activeCodes },
          { icon: Users,     label: "Total Redemptions",value: totalActiveUses },
          { icon: Percent,   label: "Avg Discount",     value: "32 Cr" },
          { icon: BarChart2, label: "Promo GMV",        value: `₹${(totalActiveUses * 38).toLocaleString("en-IN")}` },
        ].map(({ icon: Icon, label, value }) => (
          <Card key={label} className="border-2 border-yellow-300 bg-yellow-50">
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-muted-foreground">{label}</CardTitle>
              <Icon className="w-4 h-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── Generator ── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-yellow-600" />
          Code Generator
        </h2>
        <Card className="border-2 border-yellow-400">
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Prefix</label>
                <Input
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  placeholder="FITBHARAT"
                  className="uppercase"
                  maxLength={12}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Type</label>
                <Select value={discountType} onValueChange={(v) => setDiscountType(v as "FLAT" | "PERCENT")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FLAT">Flat (Credits)</SelectItem>
                    <SelectItem value="PERCENT">Percent (%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Discount {discountType === "FLAT" ? "(credits)" : "(%)"}
                </label>
                <Input
                  type="number"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  min={1}
                  max={discountType === "PERCENT" ? 100 : 500}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Max Redemptions</label>
                <Input
                  type="number"
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  min={1}
                  max={10000}
                />
              </div>
            </div>
            <div className="flex items-center gap-4 mt-4">
              <Button
                onClick={handleGenerate}
                disabled={generating || !prefix.trim()}
                className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950"
              >
                <Plus className="w-4 h-4 mr-2" />
                {generating ? "Generating…" : "Generate Code"}
              </Button>
              {lastGenerated && (
                <div className="flex items-center gap-2 bg-yellow-100 border border-yellow-300 rounded-lg px-4 py-2">
                  <span className="font-mono font-bold text-yellow-900 text-sm">{lastGenerated}</span>
                  <CopyButton text={lastGenerated} />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      {/* ── Code List ── */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Tag className="w-5 h-5 text-yellow-600" />
          All Promo Codes
        </h2>
        <div className="space-y-2">
          {codes.map((c) => {
            const usePct = c.maxUses > 0 ? Math.min(100, Math.round((c.used / c.maxUses) * 100)) : 0;
            return (
              <Card key={c.code} className="border border-yellow-200">
                <CardContent className="pt-4 pb-3">
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-base">{c.code}</span>
                      <CopyButton text={c.code} />
                    </div>
                    <Badge className={`text-xs border ${STATUS_BADGE[c.status]}`} variant="outline">
                      {c.status}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {c.type === "FLAT" ? `${c.discount} Cr off` : `${c.discount}% off`}
                    </span>
                    <span className="text-sm text-muted-foreground ml-auto">
                      {c.used} / {c.maxUses} uses
                    </span>
                    <span className="text-xs text-muted-foreground hidden md:block">
                      Expires: {c.expiresIn}
                    </span>
                  </div>
                  <div className="mt-2 w-full bg-yellow-100 rounded-full h-1.5">
                    <div
                      className="h-1.5 rounded-full bg-yellow-500 transition-all"
                      style={{ width: `${usePct}%` }}
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* ── Campaigns Placeholder ── */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Campaigns (Coming Soon)</h2>
        <Card className="border border-dashed border-yellow-400 bg-yellow-50/50">
          <CardContent className="py-10 text-center text-muted-foreground">
            <Megaphone className="w-10 h-10 mx-auto mb-3 text-yellow-400" />
            <p className="font-medium">SMS &amp; Push Campaign Builder</p>
            <p className="text-sm mt-1">Target users by last booking date, city, or facility type.</p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
