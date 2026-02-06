i need you to help me come up with a plan to provide trading intelligent analyst hackathon track context,for my coding agent, so the idea goes like this: 

project structure
2 user interface, 1 from user and 1 from company’s social account manager

Tech stack:
next.js
Langgraph
Fastmcp
Fastapi
Supabase
External apis for stock, crypto price and real world news, such as (mediastack, newsdata.io etc)


Product Specification:
Next.js
Have 2 portal povs in the same repo but different page, 
1. user POV 
User have a mocked terminal with simple buttons to do orders, get to select action (sell/buy), amount etc, Have another page to chat with bot, and have another page called personalized newsletter that our bot push event driven news to user
2. Deriv social media manager POV
When price action event happens, it will trigger analysis with real world news and generate x and linkedin context to provide trading post and insight, and with a page that shows price action event, insights collected allows content manager to approve or decline post, or reprompt post creation with those information and with customization prompt from social media manager
Provide fined tuned content style, such as warrant buffet style, donald trump style and michael burry

FastApi
Handle endpoint request from frontend

FastMCP
Expose tools such as supabase queries to extract user past investing behaviour, External api to query news, query price action of custom stock/crypto/commodities

Langgraph:
Give rules and expose tools for agent to orchestrate actions to provide desired output for both the 
** 
Extra requirements:
1.0 Workflow combination:
The Intelligent Trading Analyst challenge specifically asks for "behavioral awareness". You can make your correlation "smarter" than standard bots by adding this logic:
Price Drop + Bad News: Agent confirms high correlation.
Check User History: Agent sees the user usually "revenge trades" (doubles down) after a news-driven drop.
The Intelligent Output: Instead of just saying "News caused this," the agent says: "The price dropped due to the Fed news. In the past, you've lost 20% by trying to buy these dips too early. I recommend staying flat for 2 hours".
By combining Statistical Correlation (News + Price) with Behavioral Context (User History), you move from a simple "classifier" to the "Trading Coach" or "Calm Analyst" personas described in your document.

2.0 Entry point (endpoint) for manual event trigger for whole news analysis + price action analysis + user behaviour + comment pipeline

3.0  "Strong Correlation" has to be Verified and justified
To ensure the news actually caused the drop rather than just being a coincidence, the AI uses several validation layers:
Temporal Proximity (The Window): The system looks for "Abnormal Returns" within a very tight window (e.g., minutes or hours) around the news release. If the drop happened at 10:00 AM but the news broke at 2:00 PM, the correlation is discarded.
Relevance Scoring: The AI doesn't just look for "bad news"; it checks if the news mentions the specific Entity (ticker) or Macro Factor (e.g., Fed interest rates) that the asset is sensitive to.
Magnitude vs. Sentiment: A "strong" correlation usually requires the intensity of the sentiment to match the severity of the price move. A minor negative headline paired with a massive 10% crash might suggest the "real" cause hasn't been found yet.

