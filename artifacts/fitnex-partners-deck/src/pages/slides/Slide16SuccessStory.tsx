export default function Slide16SuccessStory() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_#1E3560_0%,_transparent_50%)]" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Story</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[3.6vw] tracking-tight text-white">Success Story</h2>
        <div className="mt-[3vh] flex-1 flex flex-col justify-center gap-[3vh]">
          <div className="bg-card/60 backdrop-blur-md rounded-[1.5vw] p-[2.5vw] border border-red-500/20">
            <p className="font-display font-bold text-[2vw] text-red-400 mb-[1vh]">आज</p>
            <div className="flex items-center gap-[2vw]">
              <p className="text-[2.4vw] text-white/70">0 Revenue</p>
              <p className="text-[2vw] text-muted">2 PM – खाली Gym</p>
            </div>
          </div>
          <div className="flex items-center justify-center">
            <div className="w-[3vw] h-[3vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.6vw]">↓</div>
          </div>
          <div className="bg-card/60 backdrop-blur-md rounded-[1.5vw] p-[2.5vw] border border-orange/20">
            <p className="font-display font-bold text-[2vw] text-orange mb-[1vh]">3 Months Later</p>
            <div className="flex flex-wrap gap-[2vw]">
              <p className="text-[2.2vw] text-white">25 Users Daily</p>
              <p className="text-[2.2vw] text-white">→ Membership Conversion</p>
              <p className="text-[2.2vw] text-white">→ Additional Revenue</p>
              <p className="text-[2.2vw] text-white">→ Business Growth</p>
            </div>
          </div>
        </div>
        <div className="mt-[2vh] text-center">
          <p className="font-body font-semibold text-[2vw] text-orange">यही हमारा लक्ष्य है।</p>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>16 / 18</span>
        </div>
      </div>
    </div>
  );
}
