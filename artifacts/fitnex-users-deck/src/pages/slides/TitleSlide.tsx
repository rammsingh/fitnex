export default function TitleSlide() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute -top-[18vh] -right-[6vw] w-[42vw] h-[42vw] rounded-full bg-peach/70" />
      <div className="absolute -bottom-[14vh] -left-[10vw] w-[36vw] h-[36vw] rounded-full bg-sand" />
      <div className="absolute top-[16vh] left-[60vw] w-[7vw] h-[22vw] bg-sky rounded-[4vw] rotate-[18deg]" />
      <div className="absolute bottom-[20vh] right-[16vw] w-[11vw] h-[5.5vw] bg-lilac rounded-t-full" />
      <div className="absolute top-[52vh] right-[7vw] w-[3.5vw] h-[3.5vw] bg-peach rounded-full" />
      <div className="relative z-10 mx-[6vw] my-[8vh] h-[84vh] bg-white/50 backdrop-blur-md rounded-[2vw] px-[4vw] py-[5vh] flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.6vw] h-[3.6vw] bg-primary rounded-[0.9vw] flex items-center justify-center text-white font-display font-extrabold text-[3vw]">F</div>
            <span className="font-display font-bold text-[2.2vw] text-primary">fitnex.co.in</span>
          </div>
          <div className="bg-sky/60 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[2.2vw] tracking-wider text-primary uppercase">For You</div>
        </div>
        <div className="max-w-[64vw]">
          <h1 className="font-display font-extrabold text-[8vw] leading-[1.05] tracking-tight text-primary">Fitnex</h1>
          <p className="mt-[3vh] font-display font-bold text-[3.2vw] text-primary/90 text-pretty">One Pass. Every Fitness Experience in your city.</p>
          <p className="mt-[1.5vh] text-[2.4vw] text-muted text-pretty">Discover, book, and access gyms and yoga studios — all with one wallet.</p>
        </div>
        <div className="flex items-center justify-between text-[2.2vw] text-muted">
          <span>fitnex.co.in</span>
          <span>01 / 08</span>
        </div>
      </div>
    </div>
  );
}
