export default function Slide18ThankYou() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_#FF6B00_0%,_transparent_45%)] opacity-15" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_#1E3560_0%,_transparent_50%)]" />
      <div className="relative z-10 h-full flex flex-col justify-between px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Contact</div>
        </div>
        <div className="text-center">
          <h2 className="font-display font-extrabold text-[6vw] tracking-tight text-white">Thank You</h2>
          <div className="mt-[3vh] mx-auto w-[6vw] h-[0.4vh] bg-orange rounded-full" />
          <p className="mt-[3vh] font-body font-semibold text-[2.4vw] text-white/90">Ready to Increase Your Revenue?</p>
          <p className="mt-[1.5vh] text-[2vw] text-orange font-display font-bold">Become a Founding Partner Today</p>
        </div>
        <div className="flex flex-col items-center gap-[1vh]">
          <p className="text-[1.8vw] text-muted">Website: www.fitnex.co.in</p>
          <p className="text-[1.8vw] text-muted">Email: partners@fitnex.co.in</p>
          <p className="text-[1.8vw] text-muted">Phone: +91-XXXXXXXXXX</p>
        </div>
        <div className="flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>18 / 18</span>
        </div>
      </div>
    </div>
  );
}
