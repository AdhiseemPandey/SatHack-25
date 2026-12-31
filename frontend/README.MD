Complete Frontend Structure - Organized components with proper routing

Homepage with Three Scanners - Clean interface with three main options

Auto Wallet Connection - MetaMask automatically pops up when Transaction Scanner is selected

Real-time Transaction Scanning - Can scan transactions directly from the page

Backend Integration - All components properly sync with backend APIs

Error Handling - Comprehensive error states and user feedback

Loading States - Smooth loading animations and progress indicators

Responsive Design - Works on desktop and mobile devices

Modern UI/UX - Beautiful gradients, animations, and professional styling




npm install 
npm start

### API configuration

All requests use one configurable API client. To use a deployed backend, create
`frontend/.env` with `REACT_APP_API_URL=https://api.example.com`. Local development
defaults to `http://localhost:5000`; production defaults to same-origin `/api`.
