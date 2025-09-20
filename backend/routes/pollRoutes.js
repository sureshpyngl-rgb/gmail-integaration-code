// routes/pollRoutes.js
import express from 'express';
import { 
    createPoll, 
    voteOnPoll, 
    getAllPolls, 
    getLivePolls, 
    getPollById, 
    getMyPolls, 
    getParticipatedPolls,
    generateImage,
    sendPoll,
    votePoll as ampVotePoll,
    resultsPoll
} from '../controllers/pollController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

/* -------------------- Public Routes -------------------- */
// Get all polls
router.get('/all', getAllPolls);

// Get live polls (not expired)
router.get('/live', getLivePolls);

// Get a single poll by ID
router.get('/:pollId', getPollById);

// Generate an image (no auth required)
router.post('/generate-image', generateImage);

/* -------------------- Protected Routes -------------------- */
// User must be logged in
router.post('/create-poll', protect, createPoll);
router.post('/:pollId/vote', protect, voteOnPoll);
router.get('/my-polls', protect, getMyPolls);
router.get('/participated', protect, getParticipatedPolls);

// Send Gmail AMP poll (requires login)
router.post('/send-poll', sendPoll);

/* -------------------- Gmail AMP Poll Interaction (Public) -------------------- */
// These routes are accessed by Gmail AMP iframe, so no auth middleware
router.post('/vote', ampVotePoll);
router.get('/results', resultsPoll);

export default router;
