import { db, facilitiesTable, slotsTable } from "@workspace/db";

type FacilitySeed = {
  name: string;
  type: "GYM" | "YOGA";
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  baseCreditCost: number;
  rating: number;
  amenities: string[];
  imageUrl: string;
};

const FACILITIES: FacilitySeed[] = [
  // Bengaluru cluster (default location lat 12.9716, lon 77.5946)
  {
    name: "Iron Forge MG Road",
    type: "GYM",
    address: "12 MG Road, Bengaluru",
    city: "Bengaluru",
    latitude: 12.9756,
    longitude: 77.6055,
    baseCreditCost: 120,
    rating: 4.7,
    amenities: ["Free weights", "Personal trainer", "Locker", "Shower"],
    imageUrl: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=70",
  },
  {
    name: "Anahata Yoga Studio Indiranagar",
    type: "YOGA",
    address: "100ft Road, Indiranagar, Bengaluru",
    city: "Bengaluru",
    latitude: 12.9719,
    longitude: 77.6412,
    baseCreditCost: 90,
    rating: 4.9,
    amenities: ["Mats provided", "AC", "Beginner friendly", "Pranayama"],
    imageUrl: "https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=900&q=70",
  },
  {
    name: "Powerhouse Koramangala",
    type: "GYM",
    address: "5th Block, Koramangala, Bengaluru",
    city: "Bengaluru",
    latitude: 12.9352,
    longitude: 77.6245,
    baseCreditCost: 150,
    rating: 4.6,
    amenities: ["Crossfit", "Cardio zone", "Sauna", "Steam"],
    imageUrl: "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?auto=format&fit=crop&w=900&q=70",
  },
  {
    name: "Surya Yoga Jayanagar",
    type: "YOGA",
    address: "4th Block, Jayanagar, Bengaluru",
    city: "Bengaluru",
    latitude: 12.9250,
    longitude: 77.5938,
    baseCreditCost: 80,
    rating: 4.8,
    amenities: ["Hatha", "Vinyasa", "Meditation", "Tea bar"],
    imageUrl: "https://images.unsplash.com/photo-1588286840104-8957b019727f?auto=format&fit=crop&w=900&q=70",
  },
  {
    name: "Beast Gym HSR Layout",
    type: "GYM",
    address: "27th Main, HSR Layout, Bengaluru",
    city: "Bengaluru",
    latitude: 12.9116,
    longitude: 77.6473,
    baseCreditCost: 140,
    rating: 4.5,
    amenities: ["Olympic platform", "Functional", "Protein bar"],
    imageUrl: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=70",
  },
  {
    name: "Flow Studio Whitefield",
    type: "YOGA",
    address: "ITPL Main Road, Whitefield, Bengaluru",
    city: "Bengaluru",
    latitude: 12.9698,
    longitude: 77.7500,
    baseCreditCost: 110,
    rating: 4.7,
    amenities: ["Aerial yoga", "AC", "Showers"],
    imageUrl: "https://images.unsplash.com/photo-1599447421416-3414500d18a5?auto=format&fit=crop&w=900&q=70",
  },
  {
    name: "Cult Fit Domlur",
    type: "GYM",
    address: "Domlur, Bengaluru",
    city: "Bengaluru",
    latitude: 12.9611,
    longitude: 77.6387,
    baseCreditCost: 130,
    rating: 4.6,
    amenities: ["HIIT", "Strength", "Group classes"],
    imageUrl: "https://images.unsplash.com/photo-1540497077202-7c8a3999166f?auto=format&fit=crop&w=900&q=70",
  },
  // A couple in Mumbai + Delhi to make the city list interesting
  {
    name: "Talwalkars Bandra",
    type: "GYM",
    address: "Linking Road, Bandra, Mumbai",
    city: "Mumbai",
    latitude: 19.0596,
    longitude: 72.8295,
    baseCreditCost: 160,
    rating: 4.5,
    amenities: ["Cardio", "Strength", "Personal trainer"],
    imageUrl: "https://images.unsplash.com/photo-1593079831268-3381b0db4a77?auto=format&fit=crop&w=900&q=70",
  },
  {
    name: "Yoga House Khar",
    type: "YOGA",
    address: "Khar West, Mumbai",
    city: "Mumbai",
    latitude: 19.0696,
    longitude: 72.8369,
    baseCreditCost: 120,
    rating: 4.8,
    amenities: ["Mysore style", "Cafe", "Mats provided"],
    imageUrl: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=900&q=70",
  },
  {
    name: "Anytime Fitness CP",
    type: "GYM",
    address: "Connaught Place, New Delhi",
    city: "Delhi",
    latitude: 28.6315,
    longitude: 77.2167,
    baseCreditCost: 145,
    rating: 4.4,
    amenities: ["24/7", "Cardio", "Strength"],
    imageUrl: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=900&q=70",
  },
];

function buildSlotsForFacility(facility: { id: string; baseCreditCost: number }) {
  const slots: Array<{
    facilityId: string;
    startTime: Date;
    endTime: Date;
    totalCapacity: number;
    currentOccupancy: number;
    creditCost: number;
  }> = [];
  const now = new Date();
  for (let dayOffset = 0; dayOffset < 3; dayOffset += 1) {
    for (const hour of [6, 8, 10, 12, 17, 19, 20]) {
      const start = new Date(now);
      start.setDate(now.getDate() + dayOffset);
      start.setHours(hour, 0, 0, 0);
      // Skip slots that have already ended for "today"
      if (dayOffset === 0 && start <= now) continue;
      const end = new Date(start);
      end.setHours(hour + 1, 0, 0, 0);
      const capacity = 10 + (hour % 3) * 5;
      const occupancy = Math.floor(capacity * (0.2 + ((hour + dayOffset) % 5) * 0.1));
      slots.push({
        facilityId: facility.id,
        startTime: start,
        endTime: end,
        totalCapacity: capacity,
        currentOccupancy: Math.min(occupancy, capacity),
        creditCost: facility.baseCreditCost,
      });
    }
  }
  return slots;
}

async function main() {
  const existing = await db.select().from(facilitiesTable);
  if (existing.length > 0) {
    console.log(`[seed] Already seeded (${existing.length} facilities). Skipping.`);
    return;
  }

  console.log("[seed] Seeding facilities…");
  const inserted = await db.insert(facilitiesTable).values(FACILITIES).returning();
  console.log(`[seed] Inserted ${inserted.length} facilities.`);

  const allSlots = inserted.flatMap((f) => buildSlotsForFacility({ id: f.id, baseCreditCost: f.baseCreditCost }));
  if (allSlots.length > 0) {
    await db.insert(slotsTable).values(allSlots);
    console.log(`[seed] Inserted ${allSlots.length} slots.`);
  }

  console.log("[seed] Done.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[seed] Failed:", err);
    process.exit(1);
  });
