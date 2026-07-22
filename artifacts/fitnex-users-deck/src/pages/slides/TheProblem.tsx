export default function TheProblem() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute -top-[16vh] -left-[8vw] w-[34vw] h-[34vw] rounded-full bg-sky/70" />
      <div className="absolute -bottom-[16vh] -right-[6vw] w-[38vw] h-[38vw] rounded-full bg-sand" />
      <div className="absolute top-[10vh] right-[10vw] w-[6vw] h-[18vw] bg-lilac rounded-[3.5vw] -rotate-[20deg]" />
      <div className="relative z-10 mx-[6vw] my-[8vh] h-[84vh] bg-white/50 backdrop-blur-md rounded-[2vw] px-[4vw] py-[5vh] flex flex-col">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.6vw] h-[3.6vw] bg-primary rounded-[0.9vw] flex items-center justify-center text-white font-display font-extrabold text-[3vw]">F</div>
            <span className="font-display font-bold text-[2.2vw] text-primary">fitnex.co.in</span>
          </div>
          <div className="bg-peach/60 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[2.2vw] tracking-wider text-primary uppercase">The Challenge</div>
        </div>
        <h2 className="mt-[4vh] font-display font-extrabold text-[4.2vw] tracking-tight text-primary">The Problem</h2>
        <div className="mt-[4vh] grid grid-cols-3 gap-[2vw] flex-1">
          <div className="bg-sand/70 rounded-[1.5vw] p-[2vw] flex flex-col gap-[2vh]">
            <div className="w-[3.5vw] h-[3.5vw] rounded-full bg-primary text-white font-display font-extrabold text-[2.4vw] flex items-center justify-center">1</div>
            <p className="text-[2.6vw] leading-snug text-primary text-pretty">Gym memberships lock you into one place for months</p>
          </div>
          <div className="bg-sky/60 rounded-[1.5vw] p-[2vw] flex flex-col gap-[2vh]">
            <div className="w-[3.5vw] h-[3.5vw] rounded-full bg-primary text-white font-display font-extrabold text-[2.4vw] flex items-center justify-center">2</div>
            <p className="text-[2.6vw] leading-snug text-primary text-pretty">Trying a new studio means another signup, another fee</p>
          </div>
          <div className="bg-peach/60 rounded-[1.5vw] p-[2vw] flex flex-col gap-[2vh]">
            <div className="w-[3.5vw] h-[3.5vw] rounded-full bg-primary text-white font-display font-extrabold text-[2.4vw] flex items-center justify-center">3</div>
            <p className="text-[2.6vw] leading-snug text-primary text-pretty">Finding good fitness options nearby is a guessing game</p>
          </div>
        </div>
        <div className="mt-[3vh] flex items-center justify-between text-[2.2vw] text-muted">
          <span>fitnex.co.in</span>
          <span>02 / 08</span>
        </div>
      </div>
    </div>
  );
}
