import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { motion } from 'framer-motion';
import TransactionScanner from './TransactionScanner';
import Web3Integration from './Web3Integration';

const PageContainer = styled.div`
  min-height: 100vh;
  padding: 24px;
`;

const Header = styled(motion.header)`
  text-align: center;
  padding: 64px 20px 32px;
  color: white;
  max-width: 800px;
  margin: 0 auto;
`;

const Title = styled.h1`
  font-size: clamp(2rem, 4vw, 3rem);
  font-weight: 700;
  margin-bottom: 16px;
  letter-spacing: -.035em;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
`;

const Subtitle = styled.p`
  font-size: clamp(0.9rem, 2vw, 1.1rem);
  opacity: 0.9;
  font-weight: 400;
  max-width: 600px;
  margin: 0 auto;
  line-height: 1.6;
`;

const BackButton = styled(motion.button)`
  position: absolute;
  top: 20px;
  left: 20px;
  background: rgba(17, 38, 57, 0.72);
  color: white;
  border: none;
  padding: 12px 20px;
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.3);

  &:hover {
  background: rgba(53, 84, 106, 0.8);
  }
`;

const ContentContainer = styled.div`
  max-width: 940px;
  margin: 0 auto;
  padding: 34px;
  background: #f8fbfd;
  border-radius: 18px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, .24);
  @media (max-width: 620px) { padding: 22px 16px; }
`;

function TransactionScannerPage({ backendStatus }) {
  const navigate = useNavigate();
  const [web3Enabled, setWeb3Enabled] = useState(false);

  return (
    <PageContainer>
      <BackButton
        onClick={() => navigate('/')}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        ← Back to Home
      </BackButton>

      <Header
        initial={{ opacity: 0, y: -30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <Title>
          <span>🔗</span>
          Transaction Security Scanner
        </Title>
        <Subtitle>
          Manual JSON scans • Optional Ethereum wallet lookup
        </Subtitle>
      </Header>

      <ContentContainer>
        <Web3Integration 
          onWeb3Enabled={setWeb3Enabled} 
          backendStatus={backendStatus}
          autoConnect={true}
        />
        
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          <TransactionScanner 
            web3Enabled={web3Enabled} 
            backendStatus={backendStatus}
            autoConnect={true}
          />
        </motion.div>
      </ContentContainer>
    </PageContainer>
  );
}

export default TransactionScannerPage;
