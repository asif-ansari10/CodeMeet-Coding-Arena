import "./HeroSection.css";

export default function HeroSection() {
  return (
    <section id="hero" className="hero-section">
      <div className="hero-container">
        <div className="hero-text">
          <h1>
            Welcome to <br />
            <span>CodeMeet Arena</span>
          </h1>
          <p>
            Join the ultimate coding competition platform. Test your skills,
            compete with the best, and climb the leaderboard!
          </p>
          <div className="hero-buttons">
            <button className="btn-primary">Get Started</button>
            <button className="btn-outline">Learn More</button>
          </div>
        </div>

        <div className="hero-code">
          <pre>
            <code>
{`function compete() {

  let skills = "awesome";
  
  return "Winner!";
}`}
            </code>
          </pre>
        </div>
      </div>
    </section>
  );
}
