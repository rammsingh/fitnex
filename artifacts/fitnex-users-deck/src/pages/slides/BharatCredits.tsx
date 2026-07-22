export default function BharatCredits() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute -top-[14vh] -right-[8vw] w-[34vw] h-[34vw] rounded-full bg-sand" />
      <div className="absolute -bottom-[12vh] -left-[8vw] w-[28vw] h-[28vw] rounded-full bg-lilac/60" />
      <div className="absolute top-[60vh] right-[10vw] w-[4vw] h-[4vw] bg-sky rounded-full" />
      <div className="relative z-10 mx-[6vw] my-[8vh] h-[84vh] bg-white/50 backdrop-blur-md rounded-[2vw] px-[4vw] py-[5vh] flex flex-col">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.6vw] h-[3.6vw] bg-primary rounded-[0.9vw] flex items-center justify-center text-white font-display font-extrabold text-[3vw]">F</div>
            <span className="font-display font-bold text-[2.2vw] text-primary">fitnex.co.in</span>
          </div>
          <div className="bg-sand rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[2.2vw] tracking-wider text-primary uppercase">Wallet</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[4.2vw] tracking-tight text-primary">Bharat Credits</h2>
        <div className="mt-[3vh] flex gap-[2.5vw] flex-1 items-stretch">
          <div className="w-[34vw] bg-primary rounded-[1.5vw] flex flex-col items-center justify-center text-center px-[2vw]">
            <p className="font-display font-extrabold text-[5.5vw] leading-none text-white">1 = Rs 10</p>
            <p className="mt-[2vh] font-display font-bold text-[2.4vw] text-white/90 text-balance">1 credit = Rs 10</p>
          </div>
          <div className="flex-1 flex flex-col justify-center gap-[3vh]">
            <div className="flex items-start gap-[1.2vw]">
              <div className="mt-[0.8vh] w-[1.1vw] h-[1.1vw] rounded-full bg-peach shrink-0" />
              <p className="text-[2.6vw] leading-snug text-primary text-pretty">Top up your wallet once, use credits anywhere on Fitnex</p>
            </div>
            <div className="flex items-start gap-[1.2vw]">
              <div className="mt-[0.8vh] w-[1.1vw] h-[1.1vw] rounded-full bg-sky shrink-0" />
              <p className="text-[2.6vw] leading-snug text-primary text-pretty">100 free credits when you sign up</p>
            </div>
            <div className="flex items-start gap-[1.2vw]">
              <div className="mt-[0.8vh] w-[1.1vw] h-[1.1vw] rounded-full bg-lilac shrink-0" />
              <p className="text-[2.6vw] leading-snug text-primary text-pretty">Earn 10 bonus credits for every friend you refer</p>
            </div>
          </div>
        </div>
        <div className="mt-[3vh] flex items-center justify-between text-[2.2vw] text-muted">
          <span>fitnex.co.in</span>
          <span>04 / 08</span>
        </div>
      </div>
    </div>
  );
}
