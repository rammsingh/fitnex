export default function YourPartnerHub() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute -top-[16vh] -left-[10vw] w-[36vw] h-[36vw] rounded-full bg-sand" />
      <div className="absolute -bottom-[14vh] -right-[8vw] w-[32vw] h-[32vw] rounded-full bg-lilac/70" />
      <div className="absolute top-[12vh] right-[12vw] w-[5vw] h-[16vw] bg-peach rounded-[3vw] rotate-[24deg]" />
      <div className="relative z-10 mx-[6vw] my-[8vh] h-[84vh] bg-white/50 backdrop-blur-md rounded-[2vw] px-[4vw] py-[5vh] flex flex-col">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.6vw] h-[3.6vw] bg-primary rounded-[0.9vw] flex items-center justify-center text-white font-display font-extrabold text-[3vw]">F</div>
            <span className="font-display font-bold text-[2.2vw] text-primary">fitnex.co.in</span>
          </div>
          <div className="bg-peach/60 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[2.2vw] tracking-wider text-primary uppercase">Your Tools</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[4.2vw] tracking-tight text-primary">Your Partner Hub</h2>
        <div className="mt-[3vh] grid grid-cols-2 gap-[1.5vw] flex-1">
          <div className="bg-sand/70 rounded-[1.5vw] px-[2vw] py-[2.5vh] flex flex-col justify-center gap-[1vh]">
            <p className="font-display font-bold text-[2.6vw] text-primary">Facility listings</p>
            <p className="text-[2.4vw] leading-snug text-primary/80 text-pretty">List facilities and manage time slots with capacity control</p>
          </div>
          <div className="bg-sky/60 rounded-[1.5vw] px-[2vw] py-[2.5vh] flex flex-col justify-center gap-[1vh]">
            <p className="font-display font-bold text-[2.6vw] text-primary">Live bookings</p>
            <p className="text-[2.4vw] leading-snug text-primary/80 text-pretty">Live booking dashboard: see who's coming, when</p>
          </div>
          <div className="bg-peach/60 rounded-[1.5vw] px-[2vw] py-[2.5vh] flex flex-col justify-center gap-[1vh]">
            <p className="font-display font-bold text-[2.6vw] text-primary">QR check-in</p>
            <p className="text-[2.4vw] leading-snug text-primary/80 text-pretty">Secure QR check-in: rotating codes verify every entry</p>
          </div>
          <div className="bg-lilac/50 rounded-[1.5vw] px-[2vw] py-[2.5vh] flex flex-col justify-center gap-[1vh]">
            <p className="font-display font-bold text-[2.6vw] text-primary">Earnings</p>
            <p className="text-[2.4vw] leading-snug text-primary/80 text-pretty">Earnings tracking and payout requests, all in one place</p>
          </div>
        </div>
        <div className="mt-[3vh] flex items-center justify-between text-[2.2vw] text-muted">
          <span>RKS Global AI Consulting Pvt. Ltd.</span>
          <span>04 / 08</span>
        </div>
      </div>
    </div>
  );
}
