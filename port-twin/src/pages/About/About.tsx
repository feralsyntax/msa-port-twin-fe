import TopBar from '../../components/Common/TopBar/TopBar';
import AboutThesis from '../../components/About/AboutThesis/AboutThesis';
import AboutDataSources from '../../components/About/AboutDataSources/AboutDataSources';
import AboutAICapabilities from '../../components/About/AboutAICapabilities/AboutAICapabilities';
import AboutLimitations from '../../components/About/AboutLimitations/AboutLimitations';
import AboutSystemArchitecture from '../../components/About/AboutSystemArchitecture/AboutSystemArchitecture';

import './About.scss';

export const AboutPage = () => {
  return (
    <div className="about-page">
      <TopBar title="About MSA PortTwin" showSearch={false} />

      <main className="about-page__viewport">
        <div className="about-page__content">
          <AboutThesis />
          <AboutDataSources />
          <AboutAICapabilities />
          <AboutLimitations />
          <AboutSystemArchitecture />
        </div>
      </main>
    </div>
  );
};

export default AboutPage;
