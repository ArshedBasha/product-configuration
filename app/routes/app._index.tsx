import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { useLoaderData, Link } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  Button,
  Text,
  Banner,
  Icon,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";

// Navigation Component
function NavigationBar() {
  return (
    <Card>
      <div style={{ 
        display: "flex", 
        gap: "0.5rem", 
        padding: "1rem",
        borderBottom: "1px solid #e1e3e5",
        marginBottom: "0"
      }}>
        <Link
          to="/app"
          style={{
            textDecoration: "none",
            padding: "0.75rem 1rem",
            borderRadius: "6px",
            backgroundColor: "#f0f8ff",
            color: "#008060",
            fontWeight: "600",
            border: "1px solid #008060",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem"
          }}
        >
          <span>🏠</span>
          Dashboard
        </Link>
        
        <Link
          to="/app/options"
          style={{
            textDecoration: "none",
            padding: "0.75rem 1rem",
            borderRadius: "6px",
            backgroundColor: "transparent",
            color: "#6d7175",
            fontWeight: "400",
            border: "1px solid transparent",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem"
          }}
        >
          <span>⚙️</span>
          Your Options
        </Link>
        
        <Link
          to="/app/products"
          style={{
            textDecoration: "none",
            padding: "0.75rem 1rem",
            borderRadius: "6px",
            backgroundColor: "transparent",
            color: "#6d7175",
            fontWeight: "400",
            border: "1px solid transparent",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem"
          }}
        >
          <span>📦</span>
          Your Products
        </Link>
      </div>
    </Card>
  );
}

export async function loader({ request }: LoaderFunctionArgs) {
  const { admin } = await authenticate.admin(request);

  // Fetch products count
  const response = await admin.graphql(
    `#graphql
      query getProducts($first: Int!) {
        products(first: $first) {
          edges {
            node {
              id
              title
            }
          }
        }
      }`,
    { variables: { first: 10 } }
  );

  const data = await response.json();
  const products = data.data?.products?.edges || [];

  return json({ productCount: products.length });
}

export default function Dashboard() {
  const { productCount } = useLoaderData<typeof loader>();

  return (
    <Page title="Dashboard">
      <Layout>
        {/* Navigation */}
        <Layout.Section>
          <NavigationBar />
        </Layout.Section>

        {/* Welcome Section */}
        <Layout.Section>
          <div style={{ 
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            borderRadius: '12px',
            padding: '3rem 2rem',
            color: 'white',
            textAlign: 'center',
            marginBottom: '2rem'
          }}>
            <div style={{ 
              maxWidth: '600px', 
              margin: '0 auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '2rem'
            }}>
              <div style={{ flex: 1 }}>
                <h1 style={{ 
                  fontSize: '1.5rem', 
                  fontWeight: 'bold', 
                  marginBottom: '1rem',
                  color: '#00D4FF'
                }}>
                  Welcome to
                </h1>
                <h2 style={{ 
                  fontSize: '1.5rem', 
                  fontWeight: 'bold', 
                  marginBottom: '1rem',
                  color: '#00D4FF'
                }}>
                  PRODUCT CONFIGURATION
                </h2>
                <p style={{ 
                  fontSize: '1.2rem', 
                  marginBottom: '2rem',
                  opacity: 0.9
                }}>
                  The ultimate solution for CRO & Upsells with Unlimited product options, variants & add-ons!
                </p>
                
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <div style={{
                    background: 'rgba(255,255,255,0.2)',
                    padding: '1rem 2rem',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}>
                    <span style={{ fontSize: '1.5rem' }}>1</span>
                    <div>
                      <div>Activate Options</div>
                      <Button size="slim" onClick={() => alert('Feature activated!')}>
                        Activate
                      </Button>
                    </div>
                  </div>
                  
                  <div style={{
                    background: 'rgba(255,255,255,0.2)',
                    padding: '1rem 2rem',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}>
                    <span style={{ fontSize: '1.5rem' }}>2</span>
                    <div>
                      <div>Create Options</div>
                      <Link to="/app/options">
                        <Button size="slim">
                          Create
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* Illustration */}
              <div style={{ 
                width: '300px',
                height: '200px',
                background: 'rgba(255,255,255,0.1)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '4rem'
              }}>
                🛠️
              </div>
            </div>
          </div>
        </Layout.Section>

        {/* Analytics Section */}
        {/* <Layout.Section>
          <Card>
            <div style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <Text variant="headingLg" as="h2">Real-time Analytics</Text>
                <Button size="slim" variant="tertiary">
                  View analytics
                </Button>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem' }}>
                <div style={{ 
                  padding: '1.5rem',
                  border: '1px solid #e1e3e5',
                  borderRadius: '8px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📊</div>
                  <Text variant="headingMd" as="h3">Total Revenue by App</Text>
                  <Text variant="headingLg" as="p" color="success">$0.00</Text>
                </div>
                
                <div style={{ 
                  padding: '1.5rem',
                  border: '1px solid #e1e3e5',
                  borderRadius: '8px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>💰</div>
                  <Text variant="headingMd" as="h3">Revenue from Add charge</Text>
                  <Text variant="headingLg" as="p" color="success">$0.00</Text>
                </div>
                
                <div style={{ 
                  padding: '1.5rem',
                  border: '1px solid #e1e3e5',
                  borderRadius: '8px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🛒</div>
                  <Text variant="headingMd" as="h3">Total Orders with Options</Text>
                  <Text variant="headingLg" as="p">0</Text>
                </div>
              </div>
            </div>
          </Card>
        </Layout.Section>*/}

        {/* Quick Tutorial Section */}
        {/*<Layout.Section>
          <Card sectioned>
            <div style={{ marginBottom: '1.5rem' }}>
              <Text variant="headingLg" as="h2">Quick Tutorial</Text>
            </div>
            
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', 
              gap: '2rem',
              alignItems: 'center' 
            }}>
              <div>
                <Text variant="headingMd" as="h3" color="subdued">1. Create and publish options</Text>
                <p style={{ margin: '0.5rem 0 1rem 0', color: '#6d7175' }}>
                  Learn to create custom options and apply them to your products.
                </p>
                <div style={{ display: 'flex', gap: '1rem' }}>
                  <Button>▶ Watch Video</Button>
                  <Button variant="plain">Read instruction</Button>
                </div>
              </div>
              
              <div style={{ 
                background: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
                borderRadius: '12px',
                padding: '2rem',
                textAlign: 'center',
                minHeight: '200px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center'
              }}>
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⚙️</div>
                <Text variant="headingMd" as="h3">ConfigPlus Option</Text>
                <p style={{ margin: '0.5rem 0', fontSize: '0.9rem' }}>
                  Efficient - Engaging - Empowering<br/>
                  Tool to customize your product
                </p>
                <div style={{ fontSize: '2rem', marginTop: '1rem' }}>2:30</div>
              </div>
            </div>
          </Card>
        </Layout.Section>*/}

        {/* Support Section */}
        {/*<Layout.Section>
          <Card sectioned>
            <div style={{ marginBottom: '1.5rem' }}>
              <Text variant="headingLg" as="h2">Support channel</Text>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem' }}>
              <div style={{ textAlign: 'center', padding: '1.5rem' }}>
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>💬</div>
                <Text variant="headingMd" as="h3">24/7 live chat support</Text>
                <p style={{ margin: '0.5rem 0 1rem 0', color: '#6d7175' }}>
                  Our expert support team is ready to assist you anytime.
                </p>
                <Button>Start a Chat</Button>
              </div>
              
              <div style={{ textAlign: 'center', padding: '1.5rem' }}>
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📚</div>
                <Text variant="headingMd" as="h3">Help center</Text>
                <p style={{ margin: '0.5rem 0 1rem 0', color: '#6d7175' }}>
                  Explore our Help Center for detailed guides and instructions.
                </p>
                <Button>Open help center</Button>
              </div>
              
              <div style={{ textAlign: 'center', padding: '1.5rem' }}>
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🎮</div>
                <Text variant="headingMd" as="h3">Feature Demo</Text>
                <p style={{ margin: '0.5rem 0 1rem 0', color: '#6d7175' }}>
                  See our app in action with a live demo store featuring sample products.
                </p>
                <Button>View Demo Store</Button>
              </div>
            </div>
          </Card>
        </Layout.Section>*/}

        {/* FAQ Section */}
        <Layout.Section>
          <Card sectioned>
            <div style={{ marginBottom: '1.5rem' }}>
              <Text variant="headingLg" as="h2">FAQs</Text>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {[
                'The differences between "Config Option" tab and "Shopify Option" tab.',
                'What to do if Config options aren\'t visible on Product Page?',
                'How can I reposition Config Option Set on Product Page?',
                'Does the app work with Shopify Online Store 2.0?',
                'Will the app slow down my website?',
                'What happens if I uninstall the app, and how does it affect my store?'
              ].map((question, index) => (
                <div key={index} style={{ 
                  padding: '1rem',
                  border: '1px solid #e1e3e5',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s'
                }} onMouseEnter={(e) => e.target.style.backgroundColor = '#f6f6f7'} 
                   onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text variant="bodyMd" as="p">{question}</Text>
                    <span style={{ fontSize: '1.2rem' }}>▼</span>
                  </div>
                </div>
              ))}
            </div>
            
            <div style={{ textAlign: 'center', marginTop: '2rem' }}>
              <Button variant="plain">📖 View more FAQs</Button>
            </div>
          </Card>
        </Layout.Section>

        {/* Quick Access to Products */}
        <Layout.Section>
          <Card sectioned>
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <Text variant="headingMd" as="h3">Ready to start?</Text>
              <p style={{ margin: '1rem 0', color: '#6d7175' }}>
                You have {productCount} products ready for configuration
              </p>
              <Link to="/app/products">
                <Button primary size="large">
                  Configure Your Products
                </Button>
              </Link>
            </div>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}