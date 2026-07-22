export default function Slide06PremiumAccess() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_#1E3560_0%,_transparent_50%)]" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Access</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[3.6vw] tracking-tight text-white text-balance">
          Premium Gym अब सभी की पहुँच में
        </h2>
        <div className="mt-[3vh] flex gap-[3vw] flex-1">
          <div className="w-[40vw] flex flex-col justify-center gap-[2vh]">
            <p className="text-[2.2vw] text-white">हर व्यक्ति</p>
            <p className="text-[2vw] text-red-400 line-through">Rs 40,000–60,000 Annual Membership नहीं खरीद सकता।</p>
            <p className="text-[2vw] text-orange font-semibold">लेकिन Rs 50 का Fitness Experience खरीद सकता है।</p>
          </div>
          <div className="flex-1 bg-card/80 backdrop-blur-md rounded-[1.5vw] p-[2vw] border border-white/10">
            <p className="font-display font-bold text-[1.6vw] text-orange mb-[1.5vh]">Customer Types</p>
            <div className="grid grid-cols-2 gap-[1vh]">
              <p className="text-[1.6vw] text-white/90">Students</p>
              <p className="text-[1.6vw] text-white/90">Working Professionals</p>
              <p className="text-[1.6vw] text-white/90">Remote Employees</p>
              <p className="text-[1.6vw] text-white/90">Housewives</p>
              <p className="text-[1.6vw] text-white/90">Travelers</p>
              <p className="text-[1.6vw] text-white/90">Nearby Residents</p>
              <p className="text-[1.6vw] text-white/90">Weekend Users</p>
            </div>
            <div className="mt-[2vh] pt-[1.5vh] border-t border-white/10">
              <p className="text-[1.5vw] text-muted">पहली Visit → Gym पसंद आई → Monthly Membership → Annual Membership</p>
            </div>
          </div>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>06 / 18</span>
        </div>
      </div>
    </div>
  );
}
