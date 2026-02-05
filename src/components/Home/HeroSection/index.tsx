"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowUp, AudioLines, Paperclip, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CustomHeroSection } from "./style";
import { api } from "@/lib/api";
import { ApiError } from "@/lib/api/client";
import { notify } from "@/lib/notify";
import { useProjectStore } from "@/stores/project.store";
import { auth } from "@/lib/auth/auth-service";
import { useRouter } from "next/navigation";
import { AuthResolverLoader } from "@/components/Auth/AuthResolverLoader";
import { usePlaygroundStore } from "@/stores/playground-store";

const quickPrompts = [
  {
    label: "Fitness Track Application",
    content: `Generate a multi-page fitness tracking web application.
Include a navbar that allows navigation between pages like Dashboard, Workouts, Progress, and Profile, with real page routing.
Add features such as workout logging, daily activity stats, calorie tracking, and progress charts, using a clean and energetic UI.`,
  },
  {
    label: "Stock Report Dashboard",
    content: `Create a multi-page stock market analytics dashboard.
Implement a persistent navbar with navigation between pages such as Overview, Stocks, Reports, and Insights, using proper client-side routing.
Display real-time stock prices, performance charts, and top gainers/losers with a professional, data-focused design.`,
  },
  {
    label: "Portfolio Website",
    content: `Build a multi-page personal portfolio website for a software developer.
Include a navbar that navigates between pages like Home, About, Projects, Experience, and Contact, with functional page transitions.
Use a modern, minimal design with responsive layout, smooth animations, and well-structured content.`,
  },
  {
    label: "Coffee Shop Website",
    content: `Generate a multi-page coffee shop website with a red and white color theme.
Add a navbar with working navigation between pages such as Home, Menu, About Us, and Contact.
Ensure clicking on navbar items performs real navigation and presents a warm, welcoming design with elegant typography.`,
  },
];

const HeroSection = () => {
  const [placeholder, setPlaceholder] = useState("");
  const [prompt, setPrompt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingOnboarding, setIsCheckingOnboarding] = useState(false);
  const setCurrentProjectId = useProjectStore(
    (state) => state.setCurrentProjectId
  );
  const { setCurrentPromptValue, setProjectId, setChatId } =
    usePlaygroundStore();
  const router = useRouter();

  const fullText = "Build a grocery app that delivers grocery in 10 minutes...";

  useEffect(() => {
    let index = 0;
    let isDeleting = false;
    let timeoutId: NodeJS.Timeout;

    const animate = () => {
      if (!isDeleting) {
        setPlaceholder(fullText.substring(0, index + 1));
        index++;
        if (index === fullText.length) {
          timeoutId = setTimeout(() => {
            isDeleting = true;
            animate();
          }, 500);
          return;
        }
        timeoutId = setTimeout(animate, 80);
      } else {
        setPlaceholder(fullText.substring(0, index));
        index--;
        if (index < 0) {
          isDeleting = false;
          timeoutId = setTimeout(animate, 500);
          return;
        }
        timeoutId = setTimeout(animate, 30);
      }
    };

    animate();
    return () => clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const storedPrompt = localStorage.getItem("n0_prompt_draft");
    if (storedPrompt) {
      setPrompt(storedPrompt);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let isMounted = true;
    const searchParams = new URLSearchParams(window.location.search);
    const type = searchParams.get("type");
    const hashParams = new URLSearchParams(
      window.location.hash.replace("#", "")
    );
    const hashToken = hashParams.get("access_token");
    const token = hashToken || localStorage.getItem("n0_access_token");
    if (!token && type !== "signup") return;

    const checkOnboarding = async () => {
      setIsCheckingOnboarding(true);
      try {
        const sessionRes = await auth.getSession();
        const fullName = sessionRes.data?.session?.profile?.full_name;
        if (!fullName) {
          router.push("/on-boarding");
        }
      } catch {
        if (type === "signup") {
          router.push("/on-boarding");
        }
      } finally {
        setIsCheckingOnboarding(false);
      }
    };

    checkOnboarding();
    return () => {
      isMounted = false;
    };
  }, [router]);

  const isSubmittingRef = useRef(false);

  if (isCheckingOnboarding) {
    return <AuthResolverLoader />;
  }

  const getReadableError = (err: unknown) => {
    if (err instanceof ApiError) {
      const payload = err.payload as any;
      const rawMessage = payload?.message || payload?.error || err.message;
      if (
        typeof rawMessage === "string" &&
        rawMessage.trim().length > 0 &&
        rawMessage.length <= 200
      ) {
        return rawMessage;
      }
      return "Something went wrong. Please try again.";
    }
    if (err instanceof Error) {
      const msg = err.message;
      if (
        typeof msg === "string" &&
        msg.trim().length > 0 &&
        msg.length <= 200
      ) {
        return msg;
      }
      return "Something went wrong. Please try again.";
    }
    return "Something went wrong. Please try again.";
  };

  const handleSend = async () => {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("n0_access_token")
        : null;
    if (!token) {
      if (typeof window !== "undefined") {
        console.log(prompt, "prompt");
        if (prompt.trim().length > 0) {
          localStorage.setItem("n0_prompt_draft", prompt.trim());
        }
        window.dispatchEvent(
          new CustomEvent("n0-auth-open", { detail: { mode: "signup" } })
        );
      }
      return;
    }
    if (isSubmittingRef.current) return;
    const trimmed = prompt.trim();
    if (!trimmed) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const project = await api.projects.createProjectFromPrompt(trimmed);

      // Store project ID, chat ID, and initial prompt in stores
      setCurrentProjectId(project?.id);
      setProjectId(project?.id);
      setChatId(project?.chatId);
      setCurrentPromptValue(trimmed);

      // Clear input
      setPrompt("");
      if (typeof window !== "undefined") {
        localStorage.removeItem("n0_prompt_draft");
      }

      notify.success("Project created.");

      // Redirect to project page
      router.push(`/project/${project?.id}`);
    } catch (err) {
      notify.error(getReadableError(err));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // const testUpload = async () => {
  //   const result = await uploadGeneratedFilesToStorage({
  //     projectId: "0a6d1df3-d51f-417a-99da-83f73aae7765",
  //     versionNumber: 4,
  //     "files": {
  //       "index.html": {
  //         "content": "<!DOCTYPE html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"UTF-8\" />\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n    <title>Generated App</title>\n  </head>\n  <body>\n    <div id=\"root\"></div>\n    <script type=\"module\" src=\"/src/main.tsx\"></script>\n  </body>\n</html>\n",
  //       },
  //       "package.json": {
  //         "content": "{\n  \"name\": \"react-website\",\n  \"private\": true,\n  \"version\": \"1.0.0\",\n  \"type\": \"module\",\n  \"scripts\": {\n    \"dev\": \"vite\",\n    \"build\": \"tsc && vite build\",\n    \"preview\": \"vite preview\"\n  },\n  \"dependencies\": {\n    \"react\": \"^18.2.0\",\n    \"react-dom\": \"^18.2.0\"\n  },\n  \"devDependencies\": {\n    \"@types/react\": \"^18.2.0\",\n    \"@types/react-dom\": \"^18.2.0\",\n    \"@vitejs/plugin-react\": \"^4.0.0\",\n    \"typescript\": \"^5.0.0\",\n    \"vite\": \"^5.0.0\"\n  }\n}",
  //       },
  //       "vite.config.ts": {
  //         "content": "import { defineConfig } from 'vite'\nimport react from '@vitejs/plugin-react'\n\n// https://vitejs.dev/config/\nexport default defineConfig({\n  plugins: [react()],\n  server: {\n    port: 3000,\n    open: true\n  },\n  build: {\n    outDir: 'dist',\n    sourcemap: true\n  }\n})",
  //       },
  //       "src/main.tsx": {
  //         "content": "import React from \"react\";\nimport ReactDOM from \"react-dom/client\";\nimport App from \"./App\";\nimport \"./index.css\";\n\nReactDOM.createRoot(document.getElementById(\"root\")!).render(\n  <React.StrictMode>\n    <App />\n  </React.StrictMode>\n);",
  //       },
  //       "src/App.tsx": {
  //         "content": "function App() {\n  return (\n    <div className=\"container\">\n      <nav className=\"navbar\">\n        <div className=\"logo\">Brand</div>\n        <div className=\"nav-links\">\n          <a href=\"#home\">Home</a>\n          <a href=\"#services\">Services</a>\n          <a href=\"#about\">About</a>\n          <a href=\"#contact\">Contact</a>\n        </div>\n      </nav>\n\n      <section className=\"hero\">\n        <h1>Welcome to the Future of Innovation</h1>\n        <p>We build exceptional digital experiences that transform businesses and delight users. Discover what's possible with cutting-edge technology.</p>\n        <div className=\"hero-buttons\">\n          <button className=\"button-primary\">Get Started</button>\n          <button className=\"button-secondary\">Learn More</button>\n        </div>\n      </section>\n\n      <section className=\"section\">\n        <h2>Our Services</h2>\n        <div className=\"grid\">\n          <div className=\"card\">\n            <h3>Web Development</h3>\n            <p>Custom websites and web applications built with modern frameworks and best practices.</p>\n          </div>\n          <div className=\"card\">\n            <h3>Mobile Apps</h3>\n            <p>Native and cross-platform mobile applications for iOS and Android devices.</p>\n          </div>\n          <div className=\"card\">\n            <h3>UI/UX Design</h3>\n            <p>Beautiful, intuitive interfaces designed with your users in mind.</p>\n          </div>\n          <div className=\"card\">\n            <h3>Cloud Solutions</h3>\n            <p>Scalable cloud infrastructure and deployment strategies for your business.</p>\n          </div>\n          <div className=\"card\">\n            <h3>Consulting</h3>\n            <p>Expert guidance to help you navigate technology decisions and strategies.</p>\n          </div>\n          <div className=\"card\">\n            <h3>Support</h3>\n            <p>Ongoing maintenance and support to keep your systems running smoothly.</p>\n          </div>\n        </div>\n      </section>\n\n      <section className=\"section\">\n        <h2>Why Choose Us</h2>\n        <div className=\"grid\">\n          <div className=\"card\">\n            <h3>Expert Team</h3>\n            <p>Our skilled professionals bring years of experience to every project.</p>\n          </div>\n          <div className=\"card\">\n            <h3>Fast Delivery</h3>\n            <p>We deliver high-quality results on time, every time.</p>\n          </div>\n          <div className=\"card\">\n            <h3>24/7 Support</h3>\n            <p>Round-the-clock assistance whenever you need it.</p>\n          </div>\n        </div>\n      </section>\n    </div>\n  );\n}\n\nexport default App;"
  //       },
  //       "src/index.css": {
  //         "content": "* {\n  margin: 0;\n  padding: 0;\n  box-sizing: border-box;\n}\n\nbody {\n  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;\n  line-height: 1.6;\n  color: #1a1a2e;\n  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);\n  min-height: 100vh;\n}\n\n.container {\n  max-width: 1200px;\n  margin: 0 auto;\n  padding: 0 20px;\n}\n\n.navbar {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  padding: 20px 0;\n  border-bottom: 1px solid rgba(0, 0, 0, 0.08);\n  background: rgba(255, 255, 255, 0.9);\n  backdrop-filter: blur(10px);\n  position: sticky;\n  top: 0;\n  z-index: 100;\n  margin: 0 -20px;\n  padding-left: 20px;\n  padding-right: 20px;\n}\n\n.logo {\n  font-size: 1.75rem;\n  font-weight: 800;\n  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);\n  -webkit-background-clip: text;\n  -webkit-text-fill-color: transparent;\n  background-clip: text;\n  cursor: pointer;\n  letter-spacing: -0.5px;\n}\n\n.nav-links {\n  display: flex;\n  gap: 32px;\n  align-items: center;\n}\n\n.nav-links a {\n  text-decoration: none;\n  color: #4a4a6a;\n  font-weight: 500;\n  font-size: 0.95rem;\n  transition: color 0.3s ease;\n  position: relative;\n}\n\n.nav-links a:hover {\n  color: #667eea;\n}\n\n.nav-links a::after {\n  content: '';\n  position: absolute;\n  bottom: -4px;\n  left: 0;\n  width: 0;\n  height: 2px;\n  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);\n  transition: width 0.3s ease;\n}\n\n.nav-links a:hover::after {\n  width: 100%;\n}\n\n.hero {\n  text-align: center;\n  padding: 100px 20px;\n  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);\n  margin: 40px -20px;\n  border-radius: 24px;\n  color: white;\n}\n\n.hero h1 {\n  font-size: 3.5rem;\n  font-weight: 800;\n  margin-bottom: 20px;\n  letter-spacing: -1px;\n  line-height: 1.2;\n}\n\n.hero p {\n  font-size: 1.25rem;\n  max-width: 600px;\n  margin: 0 auto 40px;\n  opacity: 0.9;\n  line-height: 1.7;\n}\n\n.hero-buttons {\n  display: flex;\n  gap: 16px;\n  justify-content: center;\n  flex-wrap: wrap;\n}\n\n.button-primary {\n  background: white;\n  color: #667eea;\n  border: none;\n  padding: 16px 36px;\n  font-size: 1rem;\n  font-weight: 600;\n  border-radius: 50px;\n  cursor: pointer;\n  transition: all 0.3s ease;\n  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);\n}\n\n.button-primary:hover {\n  transform: translateY(-3px);\n  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.15);\n}\n\n.button-secondary {\n  background: transparent;\n  color: white;\n  border: 2px solid rgba(255, 255, 255, 0.8);\n  padding: 14px 34px;\n  font-size: 1rem;\n  font-weight: 600;\n  border-radius: 50px;\n  cursor: pointer;\n  transition: all 0.3s ease;\n}\n\n.button-secondary:hover {\n  background: rgba(255, 255, 255, 0.15);\n  border-color: white;\n  transform: translateY(-3px);\n}\n\n.section {\n  padding: 80px 0;\n}\n\n.section h2 {\n  font-size: 2.5rem;\n  font-weight: 700;\n  text-align: center;\n  margin-bottom: 50px;\n  color: #1a1a2e;\n  letter-spacing: -0.5px;\n}\n\n.grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));\n  gap: 30px;\n}\n\n.card {\n  background: white;\n  padding: 36px;\n  border-radius: 20px;\n  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.08);\n  transition: all 0.3s ease;\n  border: 1px solid rgba(0, 0, 0, 0.04);\n}\n\n.card:hover {\n  transform: translateY(-8px);\n  box-shadow: 0 20px 50px rgba(102, 126, 234, 0.15);\n}\n\n.card h3 {\n  font-size: 1.35rem;\n  font-weight: 700;\n  margin-bottom: 12px;\n  color: #1a1a2e;\n}\n\n.card p {\n  color: #6b7280;\n  font-size: 1rem;\n  line-height: 1.7;\n}\n\n@media (max-width: 768px) {\n  .hero h1 {\n    font-size: 2.25rem;\n  }\n  \n  .hero {\n    padding: 60px 20px;\n  }\n  \n  .nav-links {\n    gap: 16px;\n  }\n  \n  .section h2 {\n    font-size: 1.75rem;\n  }\n}"
  //       },
  //     },
  //   });

  //   console.log("Uploaded files:", result);
  // };

  //  const handleClick = async () => {
  //   try {
  //     await downloadProjectVersionZip({
  //       projectId: "0a6d1df3-d51f-417a-99da-83f73aae7765",
  //       versionNumber: 2,
  //     });
  //   } catch (err) {
  //     console.error("ZIP download failed", err);
  //   }
  // };

  return (
    <CustomHeroSection>
      {isSubmitting && (
        <AuthResolverLoader
          title="Initializing your project"
          subtitle="Configuring essentials for you..."
        />
      )}
      <div className="flex flex-col items-center gap-6 md:gap-6">
        <div className="flex flex-col items-center gap-2">
          <h1 className="text-[var(--Text-Black,#192028)] text-center font-stackSans text-[28px] md:text-[36px] font-light leading-normal tracking-[-0.72px] px-4 md:px-0">
            Build websites with AI & No code
          </h1>
          <p className="text-[var(--Text-Subtext,#6A6E72)] text-center font-geist text-sm md:text-base font-normal leading-normal tracking-[-0.64px] px-4 md:px-0">
            Design, build, and deploy instantly. no coding needed.
          </p>
        </div>

        {/* Textarea Container */}
        <div className="flex flex-col w-full max-w-[800px] mx-auto px-4 md:px-0">
          <div className="prompt-wrapper rounded-[20px] bg-[#e8e5e54d]">
            <div className="relative bg-white m-2 rounded-[20px] p-4 md:p-6">
              <Textarea
                placeholder={placeholder}
                value={prompt}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    handleSend();
                  }
                }}
                onChange={(event) => setPrompt(event.target.value)}
                className="min-h-[100px] md:min-h-[120px] border-none resize-none text-sm md:text-base placeholder:text-[#6A6E7299-60%]/40 focus-visible:ring-0 shadow-none p-0 mb-1"
              />

              {/* Bottom Actions */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 md:gap-2">
                  <Button
                    variant="icon-secondary"
                    size="icon-md"
                    aria-label="Add Attachments"
                  >
                    <Plus className="h-4 w-4 md:h-5 md:w-5" />
                  </Button>
                  <Button
                    variant="icon-secondary"
                    className="rounded-full h-7 md:h-8 px-2 md:px-3  gap-1"
                    aria-label="Attach Files"
                  >
                    <Paperclip className="h-3 w-3 md:h-4 md:w-4" />
                    <span className="text-xs md:text-sm text-black">
                      Attach
                    </span>
                  </Button>
                </div>

                <div className="flex items-center gap-1 md:gap-2">
                  <Button
                    variant="icon-secondary"
                    size="icon"
                    aria-label="Voice Input"
                  >
                    <AudioLines className="h-4 w-4 md:h-5 md:w-5" />
                  </Button>
                  <Button
                    variant={"icon-primary"}
                    size="icon"
                    onClick={handleSend}
                    disabled={isSubmitting || prompt.trim().length === 0}
                    aria-label="Send prompt"
                  >
                    <ArrowUp className="h-4 w-4 md:h-5 md:w-5" />
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Suggestion Chips */}
        </div>

        <div className="flex h-auto md:h-8 flex-wrap items-center justify-center gap-2 px-4 md:px-0">
          {quickPrompts?.map(
            (quickPrompt: { label: string; content: string }) => (
              <Button
                variant="outline"
                key={quickPrompt?.label}
                onClick={() => setPrompt(quickPrompt?.content)}
                className="px-3 md:px-4 py-1.5 md:py-2 bg-white rounded-full text-xs md:text-sm text-[#192028] hover:bg-[#F3F4F6] transition-colors shadow-sm border border-[#E5E7EB]"
              >
                {quickPrompt?.label}
              </Button>
            )
          )}
        </div>
        {/* <div className="flex h-auto md:h-8 flex-wrap items-center justify-center gap-2 px-4 md:px-0 font-sm">
          <button onClick={testUpload}>Test Storage Upload</button>
          <button
      onClick={handleClick}>
      Download Project ZIP
    </button>
        </div> */}
      </div>
    </CustomHeroSection>
  );
};

export default HeroSection;
