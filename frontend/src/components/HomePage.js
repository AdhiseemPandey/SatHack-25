import React from 'react';
import { API_BASE_URL } from '../api';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { motion } from 'framer-motion';

const HomeContainer = styled.div`
  min-height: 100vh;
  padding: 26px 24px 44px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
`;

const Header = styled(motion.header)`
  text-align: left;
  padding: 80px 0 52px;
  color: white;
  max-width: 1180px;
  width: 100%;
`;

const Title = styled.h1`
  font-size: clamp(2.8rem, 6vw, 5.4rem);
  font-weight: 750;
  letter-spacing: -.065em;
  line-height: .98;
  margin: 18px 0;
  max-width: 790px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 16px;
`;

const Subtitle = styled.p`
  font-size: clamp(1rem, 2.5vw, 1.3rem);
  color: #a9bfce;
  font-weight: 400;
  max-width: 660px;
  margin: 0;
  line-height: 1.6;
`;

const ScannerGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
  gap: 20px;
  max-width: 1180px;
  width: 100%;
  padding: 0;
`;

const ScannerCard = styled(motion.button)`
  background: linear-gradient(145deg, rgba(21, 39, 57, .94), rgba(12, 27, 42, .92));
  border-radius: 18px;
  padding: 30px;
  box-shadow: 0 22px 45px rgba(0, 0, 0, .18);
  border: 1px solid rgba(157, 203, 232, .15);
  text-align: left;
  cursor: pointer;
  font: inherit;
  color: inherit;
  transition: all 0.3s ease;
  min-height: 280px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;

  &:hover {
    border-color: rgba(100, 239, 216, .55);
    box-shadow: 0 25px 52px rgba(0, 0, 0, .31);
  }
`;

const ScannerIcon = styled.div`
  font-size: 2rem;
  margin-bottom: 22px;
  width: 54px;
  height: 54px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: rgba(93, 121, 255, .16);
`;

const ScannerTitle = styled.h2`
  font-size: 1.5rem;
  font-weight: 700;
  color: #f5fbff;
  margin-bottom: 10px;
`;

const ScannerDescription = styled.p`
  color: #9db1c0;
  font-size: 1rem;
  line-height: 1.5;
  margin-bottom: 22px;
`;

const ScannerFeatures = styled.ul`
  list-style: none;
  padding: 0;
  margin: 0;
  text-align: left;
  width: 100%;
`;

const FeatureItem = styled.li`
  padding: 8px 0;
  color: #bed0db;
  font-size: 0.9rem;
  display: flex;
  align-items: center;
  gap: 8px;

  &::before {
    content: '✓';
    color: var(--success-color);
    font-weight: bold;
  }
`;

const StatusBadge = styled.div`
  background: ${props => props.status === 'connected' ? 'rgba(35, 213, 181, .12)' : 'rgba(239, 68, 68, .16)'};
  border: 1px solid ${props => props.status === 'connected' ? 'rgba(35, 213, 181, .35)' : 'rgba(239, 68, 68, .35)'};
  color: ${props => props.status === 'connected' ? '#8cf7e7' : '#fca5a5'};
  padding: 8px 13px;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 600;
  margin-top: 28px;
`;

function HomePage({ backendStatus }) {
  const navigate = useNavigate();

  const scanners = [
    {
      id: 'email',
      icon: '📧',
      title: 'Email Security Scanner',
      description: 'AI-powered spam and phishing detection for emails with advanced pattern recognition.',
      features: [
        'Real-time spam detection',
        'Phishing attempt identification',
        'Suspicious link detection',
        'Urgency and credential checks'
      ],
      path: '/email-scanner'
    },
    {
      id: 'transaction',
      icon: '🔗',
      title: 'Transaction Security Scanner',
      description: 'Blockchain transaction analysis with optional wallet lookup and threat detection.',
      features: [
        'Optional wallet lookup',
        'Token operation checks',
        'Local watchlist checks',
        'Manual JSON scans'
      ],
      path: '/transaction-scanner'
    },
    {
      id: 'daily-usage',
      icon: '📊',
      title: 'Daily Usage Scanner',
      description: 'Daily activity log review and security threat analysis.',
      features: [
        'Activity pattern analysis',
        'Behavioral threat detection',
        'Privacy risk assessment',
        'Pasted log analysis'
      ],
      path: '/daily-usage-scanner'
    }
  ];

  const handleScannerClick = (path) => {
    navigate(path);
  };

  return (
    <HomeContainer>
      <Header
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <Title>🛡️ Sovereign Identity Guardian</Title>
        <Subtitle>
          Scan a redacted sample • Inputs are sent to the analysis server • Never paste secrets
        </Subtitle>
        <a style={{display: 'inline-block', marginTop: 18, color: '#76edd9'}}
           href={`${API_BASE_URL}/project-guide.pdf`} download>
          Download project Q&amp;A (PDF, 8 pages)
        </a>
      </Header>

      <ScannerGrid>
        {scanners.map((scanner, index) => (
          <ScannerCard
            key={scanner.id}
            onClick={() => handleScannerClick(scanner.path)}
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <ScannerIcon>{scanner.icon}</ScannerIcon>
            <ScannerTitle>{scanner.title}</ScannerTitle>
            <ScannerDescription>{scanner.description}</ScannerDescription>
            <ScannerFeatures>
              {scanner.features.map((feature, idx) => (
                <FeatureItem key={idx}>{feature}</FeatureItem>
              ))}
            </ScannerFeatures>
          </ScannerCard>
        ))}
      </ScannerGrid>

      <StatusBadge status={backendStatus}>
        Backend: {backendStatus === 'connected' ? 'Connected' : 'Disconnected'}
      </StatusBadge>
    </HomeContainer>
  );
}

export default HomePage;
