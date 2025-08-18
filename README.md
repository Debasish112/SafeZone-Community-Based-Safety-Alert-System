# SafeZone: Real-Time Hazard Alert and Response System

SafeZone is a full-stack application designed to enhance public safety by providing real-time hazard alerts, SOS functionality, and interactive mapping. It leverages a community-driven approach where users can report hazards, which are then verified and broadcast to others in the vicinity. The system includes role-based access for users, volunteers, and administrators.





## Prerequisites

Before you begin, ensure you have the following installed on your system:

* **Node.js**: v16 or higher
* **npm** (or yarn)
* **MongoDB**: A running instance, either locally or through a cloud service like MongoDB Atlas.

---

## Technologies & Libraries Used

The project is built with the MERN stack and utilizes several key technologies for real-time communication and mapping.

### Backend

* **Node.js**: JavaScript runtime environment.
* **Express.js**: Web application framework for creating APIs.
* **MongoDB**: NoSQL database for storing user, alert, and hazard data.
* **Mongoose**: Object Data Modeling (ODM) library for MongoDB.
* **Socket.IO**: Enables real-time, bidirectional, and event-based communication.
* **JSON Web Tokens (JWT)**: For securing APIs and managing user authentication.
* **bcryptjs**: For hashing user passwords.
* **dotenv**: For managing environment variables.
* **@google/generative-ai**: For leveraging the Gemini AI to analyze hazard reports.

### Frontend

* **React**: A JavaScript library for building user interfaces.
* **Leaflet & React-Leaflet**: For creating interactive maps.
* **Leaflet.heat**: For rendering hazard intensity as a heatmap.
* **Socket.io-client**: The client-side library for Socket.IO.
* **Tailwind CSS**: A utility-first CSS framework for styling.

## Project Structure

This structure organizes the project into distinct frontend (`src`) and backend directories, promoting a clean separation of concerns.


├── server.js               # Backend entry point, Express server, and Socket.IO setup <br>
├── config/                 # Configuration files <br>
│   └── db.js               # MongoDB database connection logic <br>
├── models/                 # Mongoose schemas defining your data structures <br>
│   ├── User.js <br>
│   ├── Alert.js <br>
│   ├── HazardReport.js <br>
│   └── ActiveHazard.js <br>
├── routes/                 # API route definitions <br>
│   ├── authRoutes.js <br>
│   ├── userRoutes.js <br>
│   ├── alertRoutes.js <br>
│   └── hazardRoutes.js <br>
├── authMiddleware.js       # JWT middleware to protect authenticated routes <br>
├── hazardScheduler.js      # Background job logic for hazard polling <br>
├── src/                    # All frontend React code <br>
│   ├── components/         # Reusable React components <br>
│   │   ├── MapComponent.js <br>
│   │   ├── AuthPanel.js <br>
│   │   ├── AdminPanel.js <br>
│   │   └── AlertList.js <br>
│   ├── App.js              # Main React application component and state management <br>
│   ├── index.js            # Entry point for the React application <br>
│   └── index.css           # Global styles for the application <br>
├── public/                 # Static assets for the frontend <br>
│   ├── index.html          # The HTML shell for the React app <br>
│   └── favicon.ico <br>
├── .env                    # Environment variables (e.g., database URI, JWT secret) <br>
├── .gitignore              # Specifies files for Git to ignore (e.g., node_modules) <br>
├── package.json            # Project metadata and list of dependencies <br>
└── README.md               # Your project's documentation file <br>












## APIs and Socket Events

The application uses a RESTful API for standard HTTP requests and Socket.IO for real-time updates.

### REST API Endpoints

* **Authentication (`/api/auth`)**
    * `POST /register`: Creates a new user account.
    * `POST /login`: Authenticates a user and returns a JWT.

* **Users (`/api/users`)**
    * `GET /all`: (Admin only) Fetches a list of all registered users.
    * `POST /update-role`: (Admin only) Updates the role of a specific user.

* **SOS Alerts (`/api/alerts`)**
    * `POST /create`: Creates a new SOS alert at the user's location.
    * `GET /all`: (Volunteer/Admin) Retrieves active alerts, optionally filtered by location.
    * `POST /resolve/:id`: (Volunteer/Admin) Marks an SOS alert as resolved.

* **Hazards (`/api/hazards`)**
    * `POST /report`: Submits a new hazard report from a user.
    * `GET /active`: Fetches active hazards within a certain radius of the user's location.
    * `POST /resolve/:id`: (Admin only) Manually resolves an active hazard.
    * `POST /confirm-resolution`: Submits a user's vote ("yes" or "no") during a hazard resolution poll.

### Socket.IO Events

* **Client to Server**
    * `registerUser`: Associates a user's ID with their socket connection upon login.
    * `updateLocation`: Periodically sends the user's current geographic coordinates to the server.

* **Server to Client**
    * `receiveAlert`: Notifies volunteers about a new SOS alert.
    * `newHazard`: Pushes a newly confirmed active hazard to nearby clients.
    * `hazardResolved`: Informs clients that a hazard has been resolved and should be removed from the map.
    * `hazardUpdated`: Sends updated hazard data (e.g., increased intensity) to clients.
    * `hazardPolling`: Sends a request to nearby users to confirm if a hazard is resolved.


---

