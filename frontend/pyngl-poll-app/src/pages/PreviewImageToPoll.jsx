import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import apiClient from "../api/axiosConfig";

const socialPlatforms = [
  { name: "Instagram", icon: "/icons/instagram.png" },
  { name: "YouTube", icon: "/icons/youtube.png" },
  { name: "WhatsApp", icon: "/icons/whatsapp.png" },
  { name: "Gmail", icon: "/icons/gmail.svg" },
  { name: "LinkedIn", icon: "/icons/linkedin.png" },
  { name: "Twitter", icon: "/icons/twitter.png" },
  { name: "Facebook", icon: "/icons/facebook.png" },
  { name: "iMessage", icon: "/icons/imessage.png" },
  { name: "SMS", icon: "/icons/sms.png" },
  { name: "Telegram", icon: "/icons/telegram.png" },
];

export default function PreviewImagePoll() {
  const { state } = useLocation();
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(false);
  const [createdPoll, setCreatedPoll] = useState(null);
  const [selectedPlatform, setSelectedPlatform] = useState(null);
  const [showGmailPopup, setShowGmailPopup] = useState(false);

  // Create poll
  const handleCreateAndSharePoll = async () => {
    setIsLoading(true);
    try {
      const pollData = {
        question: state.question,
        options: state.options,
        type: "image",
        imageUrl: state.imageUrl,
        duration: state.duration,
      };

      const response = await apiClient.post("/api/polls/create-poll", pollData);
      setCreatedPoll(response.data);
    } catch (error) {
      console.error(error);
      alert(error.response?.data?.error || "Error saving poll. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (!state) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>No poll data found. Please go back and create one.</p>
      </div>
    );
  }

  const { question, options, imageUrl } = state;
  const pollUrl = createdPoll ? `${window.location.origin}/poll/${createdPoll._id}` : "";

  const handleShare = () => {
    if (!selectedPlatform) return;

    if (selectedPlatform === "Gmail") {
      setShowGmailPopup(true); // Open modal
      return;
    }

    const encodedUrl = encodeURIComponent(pollUrl);
    let shareLink = "";

    switch (selectedPlatform) {
      case "WhatsApp":
        shareLink = `https://wa.me/?text=${encodedUrl}`;
        break;
      case "Twitter":
        shareLink = `https://twitter.com/intent/tweet?url=${encodedUrl}`;
        break;
      case "LinkedIn":
        shareLink = `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
        break;
      case "Facebook":
        shareLink = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
        break;
      case "Telegram":
        shareLink = `https://t.me/share/url?url=${encodedUrl}`;
        break;
      default:
        shareLink = pollUrl;
    }

    window.open(shareLink, "_blank");
  };

  return (
    <div className="p-4 font-sans">
      {/* Poll Preview */}
      <div className="rounded-xl border border-gray-200 p-4">
        <h2 className="font-medium mb-4">{question}</h2>

        {imageUrl && (
          <img
            src={imageUrl}
            alt="Poll visual"
            className="rounded-xl mb-4 w-full h-48 object-cover"
          />
        )}

        <div className="space-y-3">
          {options.map((opt, i) => (
            <div
              key={i}
              className="w-full border rounded-full px-4 py-2 text-center text-gray-700"
            >
              {opt}
            </div>
          ))}
        </div>

        <div className="flex justify-end mt-3 text-xs text-gray-400">
          <img src="./pynglLogoImage.png" alt="Pyngl Logo" height={15} width={41} />
        </div>
      </div>

      {/* Create Poll */}
      {!createdPoll ? (
        <button
          onClick={handleCreateAndSharePoll}
          disabled={isLoading}
          className="mt-6 w-full py-3 rounded-full text-white font-medium bg-gradient-to-r from-cyan-400 to-pink-500 disabled:opacity-50 flex items-center justify-center"
        >
          {isLoading ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent mr-3"></div>
              Creating...
            </>
          ) : (
            "Create & Share Poll"
          )}
        </button>
      ) : (
        <div className="mt-6">
          <h3 className="text-center font-semibold text-lg mb-2">Share Via</h3>
          <p className="text-center text-gray-400 text-sm mb-6">Tap to select</p>

          <div className="grid grid-cols-3 gap-4">
            {socialPlatforms.map((platform) => (
              <button
                key={platform.name}
                onClick={() => setSelectedPlatform(platform.name)}
                className={`flex flex-col items-center justify-center rounded-xl p-4 border ${
                  selectedPlatform === platform.name
                    ? "border-pink-500 bg-pink-50"
                    : "border-gray-200"
                }`}
              >
                <img
                  src={platform.icon}
                  alt={platform.name}
                  className="w-8 h-8 mb-2"
                />
                <span className="text-sm">{platform.name}</span>
              </button>
            ))}
          </div>

          <div className="flex justify-between mt-6">
            <button
              onClick={() => navigate(-1)}
              className="px-6 py-2 rounded-full border border-pink-400 text-pink-500 font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleShare}
              disabled={!selectedPlatform}
              className="px-6 py-2 rounded-full text-white font-medium bg-gradient-to-r from-pink-500 to-purple-500 disabled:opacity-50"
            >
              Share {selectedPlatform ? `(${selectedPlatform})` : ""}
            </button>
          </div>
        </div>
      )}

      {/* Gmail Popup */}
      {showGmailPopup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-96 shadow-lg">
            <h2 className="text-lg font-semibold mb-4 text-center">Share via Gmail</h2>
            <p className="text-gray-600 text-sm text-center mb-6">
              To share this poll via Gmail, connect your Google account.
            </p>
            <button
              onClick={() => {
                    window.location.href = `http://localhost:8000/auth/login?pollId=${createdPoll.pollId}`;
              }}
              className="w-full py-3 bg-red-500 text-white rounded-full font-medium"
            >
              Connect with Google
            </button>
            <button
              onClick={() => setShowGmailPopup(false)}
              className="mt-4 w-full py-2 rounded-full border border-gray-300 text-gray-600 font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
