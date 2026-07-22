export default function Slide02ProblemIndustry() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_#1E3560_0%,_transparent_50%)]" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">The Problem</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[3.6vw] tracking-tight text-white text-balance">
          भारत के Gym Industry की सबसे बड़ी समस्या
        </h2>
        <p className="mt-[1.5vh] text-[1.8vw] text-muted">Gym Owner पूरे साल मेहनत करता है... लेकिन उसकी Gym सिर्फ कुछ घंटों के लिए ही Revenue Generate करती है।</p>
        <div className="mt-[3vh] grid grid-cols-4 gap-[1.5vw] flex-1">
          <div className="bg-card/80 backdrop-blur-md rounded-[1.2vw] p-[1.5vw] flex flex-col justify-between border border-white/5">
            <div>
              <p className="font-display font-bold text-[1.6vw] text-orange">सुबह</p>
              <p className="text-[1.4vw] text-muted mt-[0.5vh]">6 AM – 10 AM</p>
            </div>
            <p className="font-display font-extrabold text-[2.4vw] text-white">Full</p>
          </div>
          <div className="bg-card/80 backdrop-blur-md rounded-[1.2vw] p-[1.5vw] flex flex-col justify-between border border-white/5">
            <div>
              <p className="font-display font-bold text-[1.6vw] text-orange">दोपहर</p>
              <p className="text-[1.4vw] text-muted mt-[0.5vh]">10 AM – 4 PM</p>
            </div>
            <div className="space-y-[0.5vh]">
              <p className="text-[1.4vw] text-red-400">Machines खाली</p>
              <p className="text-[1.4vw] text-red-400">Trainers खाली</p>
              <p className="text-[1.4vw] text-red-400">Space खाली</p>
            </div>
          </div>
          <div className="bg-card/80 backdrop-blur-md rounded-[1.2vw] p-[1.5vw] flex flex-col justify-between border border-white/5">
            <div>
              <p className="font-display font-bold text-[1.6vw] text-orange">शाम</p>
              <p className="text-[1.4vw] text-muted mt-[0.5vh]">5 PM – 9 PM</p>
            </div>
            <p className="font-display font-extrabold text-[2.4vw] text-white">Full</p>
          </div>
          <div className="bg-card/80 backdrop-blur-md rounded-[1.2vw] p-[1.5vw] flex flex-col justify-between border border-white/5">
            <div>
              <p className="font-display font-bold text-[1.6vw] text-orange">रात</p>
              <p className="text-[1.4vw] text-muted mt-[0.5vh]">9 PM के बाद</p>
            </div>
            <p className="font-display font-extrabold text-[2.4vw] text-red-400">खाली</p>
          </div>
        </div>
        <div className="mt-[2vh] bg-card/60 rounded-[1vw] px-[2vw] py-[1.5vh] border-l-[0.4vw] border-orange">
          <p className="text-[1.6vw] text-white/80 italic text-pretty">"हर खाली Machine एक खोया हुआ Revenue Opportunity है।"</p>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>02 / 18</span>
        </div>
      </div>
    </div>
  );
}
