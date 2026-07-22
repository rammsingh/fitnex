export default function BuiltInMarketing() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute -top-[16vh] -left-[6vw] w-[32vw] h-[32vw] rounded-full bg-peach/70" />
      <div className="absolute -bottom-[16vh] -right-[8vw] w-[36vw] h-[36vw] rounded-full bg-sky/70" />
      <div className="absolute top-[14vh] right-[14vw] w-[9vw] h-[4.5vw] bg-lilac rounded-t-full" />
      <div className="relative z-10 mx-[6vw] my-[8vh] h-[84vh] bg-white/50 backdrop-blur-md rounded-[2vw] px-[4vw] py-[5vh] flex flex-col">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.6vw] h-[3.6vw] bg-primary rounded-[0.9vw] flex items-center justify-center text-white font-display font-extrabold text-[3vw]">F</div>
            <span className="font-display font-bold text-[2.2vw] text-primary">fitnex.co.in</span>
          </div>
          <div className="bg-sky/60 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[2.2vw] tracking-wider text-primary uppercase">Growth</div>
        </div>
        <h2 className="mt-[2vh] font-display font-extrabold text-[4.2vw] tracking-tight text-primary">Built-In Marketing</h2>
        <div className="mt-[2.5vh] grid grid-cols-3 gap-[2vw] flex-1">
          <div className="bg-sand/70 rounded-[1.5vw] p-[1.5vw] flex flex-col gap-[1.2vh]">
            <p className="font-display font-extrabold text-[3vw] text-primary">100</p>
            <p className="text-[2.4vw] leading-snug text-primary text-pretty">Fitnex brings you customers: welcome bonus of 100 credits gets users booking immediately</p>
          </div>
          <div className="bg-peach/60 rounded-[1.5vw] p-[1.5vw] flex flex-col gap-[1.2vh]">
            <p className="font-display font-extrabold text-[3vw] text-primary">+1</p>
            <p className="text-[2.4vw] leading-snug text-primary text-pretty">Referral program: existing users bring their friends</p>
          </div>
          <div className="bg-lilac/50 rounded-[1.5vw] p-[1.5vw] flex flex-col gap-[1.2vh]">
            <p className="font-display font-extrabold text-[3vw] text-primary">AI</p>
            <p className="text-[2.4vw] leading-snug text-primary text-pretty">AI Content Studio writes marketing copy and gym descriptions for you</p>
          </div>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[2.2vw] text-muted">
          <span>RKS Global AI Consulting Pvt. Ltd.</span>
          <span>06 / 08</span>
        </div>
      </div>
    </div>
  );
}
