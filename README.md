# SHG Backend API

Node.js/Express backend API for SHG Management App.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create `.env` file (see `.env.example`):
```env
MONGODB_URI=mongodb://localhost:27017/shg_app
JWT_SECRET=your_secret_key
JWT_EXPIRE=7d
REFRESH_TOKEN_SECRET=your_refresh_secret
PORT=3000
NODE_ENV=development
```

3. Start MongoDB (if using local installation)

4. Start the server:
```bash
npm start
# or for development
npm run dev
```

## API Endpoints

### Authentication
- `POST /api/auth/send-otp` - Send OTP to phone
- `POST /api/auth/verify-otp` - Verify OTP and get tokens
- `GET /api/auth/me` - Get current user profile
- `POST /api/auth/logout` - Logout

### Groups
- `POST /api/groups/create` - Create a new group
- `POST /api/groups/join` - Join a group by code
- `GET /api/groups/my-groups` - Get user's groups
- `GET /api/groups/:groupId` - Get group details

### Transactions
- `GET /api/transactions/:groupId` - Get transactions
- `POST /api/transactions/:groupId` - Create transaction

### Savings
- `GET /api/savings/:groupId` - Get savings
- `POST /api/savings/:groupId` - Add savings

### Loans
- `POST /api/loans/:groupId/request` - Request loan
- `PUT /api/loans/:loanId/approve` - Approve loan
- `PUT /api/loans/:loanId/disburse` - Disburse loan
- `POST /api/loans/:loanId/repay` - Repay loan
- `GET /api/loans/:groupId` - Get loans

### Products
- `GET /api/products/:groupId` - Get products
- `POST /api/products/:groupId` - Create product

### Orders
- `GET /api/orders/:groupId` - Get orders
- `POST /api/orders/:groupId` - Create order
- `PUT /api/orders/:orderId/accept` - Accept order
- `PUT /api/orders/:orderId/fulfill` - Update order status

### Reports
- `GET /api/reports/:groupId` - Get reports
- `POST /api/reports/:groupId/export` - Export reports

### Dashboard
- `GET /api/dashboard/:groupId` - Get dashboard data

## Authentication

All protected endpoints require a Bearer token in the Authorization header:
```
Authorization: Bearer <access_token>
```

## Database Models

- User
- Group
- Transaction
- Loan
- LoanRepayment
- Product
- Order
- OTP

## Development

- Uses Express.js for routing
- Mongoose for MongoDB ODM
- JWT for authentication
- Role-based access control (RBAC)

