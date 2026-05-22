/**
 * DNS Fix for Local Development:
 * Some local network environments (and certain VPNs) struggle to resolve 
 * MongoDB Atlas SRV records. This block forces Node to use a reliable 
 * DNS provider locally without affecting production networking.
 */
if (process.env.NODE_ENV !== 'production') {
    const dns = require('node:dns/promises')
    dns.setServers(["1.1.1.1", "8.8.8.8"]) 
}

const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb')
require('dotenv').config()
const uri = process.env.MONGO_URI
const express = require("express")
const crypto = require("crypto")

const app = express()
app.use(express.json())

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
})

let db

async function connectDB() {
    await client.connect()
    db = client.db(process.env.MONGO_DB_NAME)
    console.log("Connected to MongoDB")
}

async function startServer() {
    try {
        await connectDB().catch(console.dir)
        app.listen(3000, () => {
            console.log("Server running on port 3000")
        })
    } catch (error) {
        console.log("Failed to connect.", error)
    }
}

app.use((req, res, next) => {
    res.set(`Access-Control-Allow-Origin`, `*`)

    if (req.method === `OPTIONS`) {
        res.set(`Access-Control-Allow-Methods`, `POST,PATCH,DELETE`)
        res.set(`Access-Control-Allow-Headers`, `Content-Type`)
        return res.sendStatus(204)
    }

    next()
})

startServer()

app.get("/", (req, res) => {
    res.send("The server is running 🔊.")
})

app.get("/posts", async (req, res) => {
    const posts = await db.collection("posts").find().toArray()
    res.json(posts)
})

app.get("/newuser", (req, res) => {
    res.sendFile("newuser.html", {root: "../megaphone-frontent"})
})

// Creating a new user
app.post("/users", async (req, res) => {
    const username = req.body.username
    const password = req.body.password

    // Validation could go here
    // * Later *

    const salt = crypto.randomBytes(16)

    // Hash the password and create new user
    // -3rd argument: how many times
    // -4th argument: number of bytes
    // -5th: model
    // -6th: function run once we have the result (hashedPassword)
    crypto.pbkdf2(password, salt, 310000, 32, "sha256", async (err, hashedPassword) => {
        if (err) {
            return res.status(500).json({"message": "failed to hash password"})
        }

        const insertResult = await db.collection("users").insertOne({
            username: username, 
            hashed_password: hashedPassword.toString('base64'), // Comes from pbkdf2 function
            salt: salt.toString('base64')
        })

        return res.status(201).json({
            _id: insertResult.insertId,
            username: username
        })
    })
})

app.post("/posts", async (req, res) => {
    const newPost = {
        body: req.body.body,
        author: req.body.author,
        timecreated: Date.now()
    }

    const insertResult = await db.collection("posts").insertOne(newPost)

    res.status(201).json({
        _id: insertResult.insertedId,
        body: newPost.body,
        author: newPost.author,
        timecreated: newPost.timecreated
    })
})

app.delete("/posts/:id", async (req, res) => {
    await db.collection("posts").deleteOne({
        _id: new ObjectId(req.params.id)
    })
    res.end()
})