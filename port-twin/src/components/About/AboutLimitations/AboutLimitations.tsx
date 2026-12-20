import './AboutLimitations.scss';

const AboutLimitations = () => {
  return (
    <section className="about-limitations">
      <div className="about-limitations__header">
        <h2 className="about-limitations__title">Limitations</h2>
        <span className="about-limitations__subtitle">SCOPE OF USE</span>
      </div>

      <div className="about-limitations__content">
        <article className="about-limitations__item">
          <h3>Not Navigation Guidance</h3>
          <p>
            This application is a decision-support and planning tool. Its predictions and
            visualisations must not be used as navigation guidance or for navigational safety
            decisions.
          </p>
        </article>

        <article className="about-limitations__item">
          <h3>Does Not Replace Official Port Systems</h3>
          <p>
            The application does not replace official port management, vessel traffic services,
            maritime authority systems or operational decision-making processes.
          </p>
        </article>

        <article className="about-limitations__item">
          <h3>Simulations Are Hypothetical</h3>
          <p>
            Simulated vessel movements and queueing outcomes represent hypothetical scenarios
            calculated from configured inputs and assumptions. They are not records of actual vessel
            movements or confirmed future events.
          </p>
        </article>

        <article className="about-limitations__item">
          <h3>Dependent on Available Data</h3>
          <p>
            Results depend on the availability, quality, temporal coverage and spatial resolution of
            input data, as well as the assumptions configured for each scenario.
          </p>
        </article>
      </div>
    </section>
  );
};

export default AboutLimitations;
