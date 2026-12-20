import './AboutDataSources.scss';
import ProvenanceBadge from '../../Common/ProvenanceBadge/ProvenanceBadge';

interface DataSource {
  id: string;
  source: 'external' | 'demo';
  title: string;
  description: string;
  accent: 'historical' | 'simulated';
}

const dataSources: DataSource[] = [
  {
    id: 'ais',
    source: 'external',
    title: 'AIS & Vessel Positions',
    description:
      'Historical and replayed Automatic Identification System (AIS) records provide vessel position, speed and heading information. These records are not necessarily live shipborne telemetry.',
    accent: 'historical',
  },
  {
    id: 'port',
    source: 'external',
    title: 'Port & Bathymetric Data',
    description:
      'Port geography, channel configuration and bathymetric inputs support spatial analysis and operational scenarios. GEBCO provides bathymetric data. These inputs are not evidence of calibration against Kenya Ports Authority operational manifests.',
    accent: 'historical',
  },
  {
    id: 'marine',
    source: 'external',
    title: 'Marine Environmental Data',
    description:
      'External environmental datasets include Copernicus Marine products, ERA5 atmospheric reanalysis, and Sentinel-3 satellite-derived products. These sources contain observations, derived products and model estimates; they should not all be interpreted as direct local measurements.',
    accent: 'historical',
  },
  {
    id: 'training',
    source: 'demo',
    title: 'Training & Demonstration Data',
    description:
      'Synthetic shallow-water simulation data is used for marine FNO training. Seeded demonstration records and simulated vessel scenarios support application demonstrations and testing; they do not represent verified operational activity.',
    accent: 'simulated',
  },
];

const AboutDataSources = () => {
  return (
    <section className="about-data-sources">
      <div className="about-data-sources__header">
        <div className="about-data-sources__heading">
          <svg
            className="about-data-sources__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5m.75-9l3-3 2.25 2.25L18 6.75" />
          </svg>

          <h2 className="about-data-sources__title">Data Sources</h2>
        </div>

        <span className="about-data-sources__subtitle">DATA ORIGINS &amp; PROVENANCE</span>
      </div>

      <div className="about-data-sources__grid">
        {dataSources.map((source) => (
          <article
            key={source.id}
            className={`about-data-sources__card about-data-sources__card--${source.accent}`}
          >
            <div className="about-data-sources__card-header">
              <ProvenanceBadge value={source.source} />
            </div>

            <h3 className="about-data-sources__card-title">{source.title}</h3>

            <p className="about-data-sources__card-description">{source.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
};

export default AboutDataSources;
