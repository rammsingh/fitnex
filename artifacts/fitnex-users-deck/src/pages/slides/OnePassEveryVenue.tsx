export default function OnePassEveryVenue() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute -top-[14vh] -right-[10vw] w-[38vw] h-[38vw] rounded-full bg-lilac/60" />
      <div className="absolute -bottom-[12vh] -left-[8vw] w-[30vw] h-[30vw] rounded-full bg-peach/70" />
      <div className="absolute bottom-[14vh] right-[8vw] w-[10vw] h-[5vw] bg-sand rounded-t-full" />
      <div className="relative z-10 mx-[6vw] my-[8vh] h-[84vh] bg-white/50 backdrop-blur-md rounded-[2vw] px-[4vw] py-[5vh] flex flex-col">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.6vw] h-[3.6vw] bg-primary rounded-[0.9vw] flex items-center justify-center text-white font-display font-extrabold text-[3vw]">F</div>
            <span className="font-display font-bold text-[2.2vw] text-primary">fitnex.co.in</span>
          </div>
          <div className="bg-sky/60 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[2.2vw] tracking-wider text-primary uppercase">Discover</div>
        </div>
        <h2 className="mt-[4vh] font-display font-extrabold text-[4.2vw] tracking-tight text-primary">One Pass, Every Venue</h2>
        <div className="mt-[4vh] flex flex-col gap-[3vh] flex-1 max-w-[70vw]">
          <div className="flex items-start gap-[1.5vw]">
            <div className="mt-[0.8vh] w-[1.2vw] h-[1.2vw] rounded-full bg-peach shrink-0" />
            <p className="text-[3vw] leading-snug text-primary text-pretty">Browse gyms and yoga studios near you on a live map</p>
          </div>
          <div className="flex items-start gap-[1.5vw]">
            <div className="mt-[0.8vh] w-[1.2vw] h-[1.2vw] rounded-full bg-sky shrink-0" />
            <p className="text-[3vw] leading-snug text-primary text-pretty">Search by city, pincode, or your current location</p>
          </div>
          <div className="flex items-start gap-[1.5vw]">
            <div className="mt-[0.8vh] w-[1.2vw] h-[1.2vw] rounded-full bg-lilac shrink-0" />
            <p className="text-[3vw] leading-snug text-primary text-pretty">Book a single slot — no long-term membership required</p>
          </div>
        </div>
        <div className="mt-[3vh] flex items-center justify-between text-[2.2vw] text-muted">
          <span>fitnex.co.in</span>
          <span>03 / 08</span>
        </div>
      </div>
    </div>
  );
}
