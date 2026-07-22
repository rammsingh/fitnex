export default function Slide03ProblemStatement() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_#1E3560_0%,_transparent_60%)]" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Problem</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[3.6vw] tracking-tight text-white">Problem Statement</h2>
        <p className="mt-[1vh] text-[2vw] text-orange font-body font-semibold">आपका Gym नहीं... आपकी खाली Capacity समस्या है।</p>
        <div className="mt-[3vh] flex flex-col gap-[2vh] flex-1 justify-center max-w-[72vw]">
          <div className="flex items-center gap-[2vw]">
            <div className="w-[4vw] h-[4vw] rounded-full bg-orange/20 flex items-center justify-center text-orange font-display font-extrabold text-[2vw]">20</div>
            <p className="text-[2.2vw] text-white">Machines</p>
          </div>
          <div className="w-[2vw] h-[0.3vh] bg-orange/40 mx-[1vw]" />
          <div className="flex items-center gap-[2vw]">
            <div className="w-[4vw] h-[4vw] rounded-full bg-red-500/20 flex items-center justify-center text-red-400 font-display font-extrabold text-[2vw]">15</div>
            <p className="text-[2.2vw] text-white">दोपहर में खाली Machines</p>
          </div>
          <div className="w-[2vw] h-[0.3vh] bg-orange/40 mx-[1vw]" />
          <div className="flex items-center gap-[2vw]">
            <div className="w-[4vw] h-[4vw] rounded-full bg-red-500/20 flex items-center justify-center text-red-400 font-display font-extrabold text-[2vw]">0</div>
            <p className="text-[2.2vw] text-white">Revenue</p>
          </div>
          <div className="w-[2vw] h-[0.3vh] bg-orange/40 mx-[1vw]" />
          <div className="flex items-center gap-[2vw]">
            <div className="w-[4vw] h-[4vw] rounded-full bg-orange/20 flex items-center justify-center text-orange font-display font-extrabold text-[1.6vw]">365</div>
            <p className="text-[2.2vw] text-white">Days → लाखों रुपये की Opportunity Loss</p>
          </div>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>03 / 18</span>
        </div>
      </div>
    </div>
  );
}
