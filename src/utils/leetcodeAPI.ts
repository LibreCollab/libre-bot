import axios from "axios";
import type { LeetCodeDailyChallenge } from "../types/index.js";

const LEETCODE_API_ENDPOINT = "https://leetcode.com/graphql";

const DAILY_CODING_CHALLENGE_QUERY = `
query questionOfToday {
  activeDailyCodingChallengeQuestion {
    date
    userStatus
    link
    question {
      acRate
      difficulty
      freqBar
      frontendQuestionId: questionFrontendId
      isFavor
      paidOnly: isPaidOnly
      status
      title
      titleSlug
      hasVideoSolution
      hasSolution
      topicTags {
        name
        id
        slug
      }
    }
  }
}`;

interface LeetCodeGraphQLResponse {
  data: {
    activeDailyCodingChallengeQuestion: LeetCodeDailyChallenge;
  };
}

export const getDailyCodingChallenge =
  async (): Promise<LeetCodeDailyChallenge | null> => {
    try {
      const response = await axios.post<LeetCodeGraphQLResponse>(
        LEETCODE_API_ENDPOINT,
        { query: DAILY_CODING_CHALLENGE_QUERY, variables: {} },
        { headers: { "Content-Type": "application/json" } }
      );

      const challenge =
        response.data.data?.activeDailyCodingChallengeQuestion;
      if (!challenge) {
        console.warn(
          "[LeetCodeAPI] Unexpected response structure:",
          response.data
        );
        return null;
      }
      return challenge;
    } catch (error) {
      console.error(
        "[LeetCodeAPI] Error fetching daily challenge:",
        error instanceof Error ? error.message : error
      );
      if (axios.isAxiosError(error) && error.response) {
        console.error("[LeetCodeAPI] Response data:", error.response.data);
        console.error("[LeetCodeAPI] Response status:", error.response.status);
      }
      return null;
    }
  };
